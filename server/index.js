import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Office } from './office.js';
import { loadConfig } from './config.js';
import { Terminal } from './terminal.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDirectory = process.env.OFFICE_DATA || path.join(root, 'data');
const config = loadConfig(root);
const port = Number(process.env.PORT) || config.port || 4700;
const allowedOrigins = new Set([`http://localhost:${port}`, `http://127.0.0.1:${port}`]);

// ---- projects ---------------------------------------------------------------
// The list lives in data/projects.json so projects added in the app are remembered.
// "projects" in config.local.json only seeds it on first run; with none, the app asks for one.

const projectsFile = path.join(dataDirectory, 'projects.json');
let registry;
try {
  registry = JSON.parse(fs.readFileSync(projectsFile, 'utf8'));
} catch {
  registry = { active: null, projects: config.projects || [] };
}
if (!registry.projects.some((project) => project.id === registry.active)) registry.active = registry.projects[0]?.id ?? null;

function saveRegistry() {
  fs.mkdirSync(dataDirectory, { recursive: true });
  fs.writeFileSync(projectsFile, JSON.stringify(registry, null, 1));
}

// Windows and macOS file systems ignore case by default; Linux does not.
const isInside = (parent, child) => {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
};
const sameFolder = (a, b) => {
  const [one, two] = [path.resolve(a), path.resolve(b)];
  return process.platform === 'linux' ? one === two : one.toLowerCase() === two.toLowerCase();
};

function addProject(name, folder, jiraKey) {
  const resolved = path.resolve(folder);
  if (!name) return 'Give the project a name.';
  if (!path.isAbsolute(folder) || !fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    return `"${folder}" is not a folder on this machine. Use the full path.`;
  }
  if (registry.projects.some((project) => sameFolder(project.path, resolved))) {
    return 'That folder is already a project.';
  }
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
  let id = slug;
  for (let count = 2; registry.projects.some((project) => project.id === id); count += 1) id = `${slug}-${count}`;
  registry.projects.push({ id, name, path: resolved, jiraKey: jiraKey || '' });
  const first = !registry.active;
  if (first) registry.active = id;
  saveRegistry();
  if (first) openOffice(id);
  return null;
}

// ---- server -------------------------------------------------------------------

const app = express();
app.use(express.static(path.join(root, 'public')));
// A Claude Code session can ask to be moved into the office (scripts/adopt.mjs). The request must carry this
// token, which lives in the data folder and so is readable only by you, and it must not come from a web page.
const tokenFile = path.join(dataDirectory, 'adopt-token');
let adoptToken = '';
try {
  adoptToken = fs.readFileSync(tokenFile, 'utf8').trim();
} catch {
  // first run: make one below
}
if (!adoptToken) {
  adoptToken = crypto.randomBytes(24).toString('hex');
  fs.mkdirSync(dataDirectory, { recursive: true });
  fs.writeFileSync(tokenFile, adoptToken, { mode: 0o600 });
}
app.post('/adopt', express.json({ limit: '10kb' }), (request, response) => {
  const given = Buffer.from(String(request.get('x-office-token') || ''));
  const expected = Buffer.from(adoptToken);
  if (request.get('origin') || given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    return response.status(403).json({ ok: false, error: 'Not allowed.' });
  }
  if (!registry.active) return response.status(400).json({ ok: false, error: 'Add your first project in the office before moving a session in.' });
  // The session joins the office whose project holds its folder, otherwise the one last in view.
  const folder = String(request.body?.cwd || '');
  const owner = registry.projects.find((project) => folder && isInside(project.path, folder));
  const result = openOffice(owner ? owner.id : registry.active).adopt(request.body || {});
  return response.status(result.ok ? 200 : 400).json(result);
});

// Pictures attached in the chat. Only the names this app made (a UUID and a picture extension) are served.
app.get('/images/:project/:file', (request, response) => {
  const { project, file } = request.params;
  if (!/^[a-z0-9-]+$/.test(project) || !/^[0-9a-f-]{36}\.(png|jpg|gif|webp)$/.test(file)) return response.sendStatus(404);
  return response.sendFile(path.join(dataDirectory, 'images', project, file), { dotfiles: 'deny' }, (error) => {
    if (error && !response.headersSent) response.sendStatus(404);
  });
});

// Browsers ask for /favicon.ico on their own; answer with the same icon.
app.get('/favicon.ico', (_request, response) => response.type('image/svg+xml').sendFile(path.join(root, 'public', 'favicon.svg')));
const server = http.createServer(app);

// Only pages served by this app may open the socket: it can direct agents on this machine.
const sockets = new WebSocketServer({
  server,
  path: '/ws',
  verifyClient: ({ origin }) => allowedOrigins.has(origin),
});

// Every project keeps its own office running, so one can be busy while you look at another. Each socket
// views one project and only hears about that one; the list of projects (and who is busy) goes to everyone.
const send = (client, message) => client.readyState === 1 && client.send(JSON.stringify(message));
const broadcast = (message) => {
  for (const client of sockets.clients) send(client, message);
};
const broadcastTo = (projectId, message) => {
  for (const client of sockets.clients) if (client.projectId === projectId) send(client, message);
};

// The terminal behind your own name tag. Off unless the config turns it on: it runs any command you type.
const terminal = new Terminal((kind, text = '', code) => broadcast({ type: 'terminal', payload: { kind, text, code } }));

const offices = new Map(); // project id -> Office, opened the first time the project is used
function openOffice(id) {
  if (!offices.has(id)) {
    const project = registry.projects.find((item) => item.id === id);
    if (!project) return null;
    offices.set(id, new Office(config, project, dataDirectory, (message) => broadcastTo(id, message)));
  }
  return offices.get(id);
}
const viewed = (socket) => offices.get(socket.projectId) || null;

const projectList = () =>
  registry.projects.map(({ id, name }) => ({
    id,
    name,
    busy: Boolean(offices.get(id)?.busy()),
    waiting: Boolean(offices.get(id)?.questions.some((question) => !question.answer)),
  }));

// How many projects have a team at work. The desktop app asks before closing on top of running agents.
app.get('/status', (_request, response) => response.json({ working: projectList().filter((project) => project.busy).length }));

// Open the one last in view; the rest open when first visited, or when adopt needs them.
if (registry.active) openOffice(registry.active);

const setupSnapshot = () => ({
  officeName: config.officeName || null,
  latitude: config.latitude,
  owner: config.ownerName,
  setup: true,
  project: null,
  demo: process.env.OFFICE_DEMO === '1',
  agents: [],
  chat: [],
  questions: [],
  logs: {},
  board: null,
  backlog: null,
});

const snapshot = (office) => ({
  type: 'snapshot',
  payload: {
    ...(office ? office.snapshot() : setupSnapshot()),
    terminal: Boolean(config.allowTerminal),
    seasons: config.seasons || {},
    projects: projectList(),
  },
});

// Tell everyone when a project starts or stops being busy, so the picker can show it.
let lastBusy = '';
setInterval(() => {
  const list = JSON.stringify(projectList());
  if (list === lastBusy) return;
  lastBusy = list;
  broadcast({ type: 'projects', payload: JSON.parse(list) });
}, 1500);

sockets.on('connection', (socket) => {
  socket.projectId = registry.active;
  send(socket, snapshot(viewed(socket)));
  socket.on('message', (raw) => {
    let message;
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }
    const field = (name, limit) => (typeof message[name] === 'string' ? message[name].trim().slice(0, limit) : '');
    const text = field('text', 8000);
    const notice = (problem) => socket.send(JSON.stringify({ type: 'notice', payload: problem }));

    const office = viewed(socket);
    if (!office && !['addProject'].includes(message.type)) return notice('Add your first project to open the office.');
    if (message.type === 'terminal' && text) {
      if (!config.allowTerminal) notice('The terminal is turned off. Set "allowTerminal": true in config.local.json and restart the office.');
      else terminal.run(text, office.project.path);
    }
    if (message.type === 'terminalStop' && config.allowTerminal) terminal.stop();
    if (message.type === 'chat' && (text || message.images?.length)) office.ownerMessage(text, message.images);
    if (message.type === 'answer' && text && field('id', 64)) office.ownerAnswer(field('id', 64), text);
    if (message.type === 'direct' && text && field('id', 64)) office.directMessage(field('id', 64), text);
    if (message.type === 'stop') office.stopAll();
    if (message.type === 'stopAgent' && field('id', 64)) office.stopAgent(field('id', 64));
    if (message.type === 'routine' && ['standup', 'endOfDay'].includes(message.kind)) office.routine(message.kind);
    if (message.type === 'project') {
      const next = openOffice(field('id', 64));
      if (!next) notice('That project is not in the list.');
      else {
        // Only this window moves. The office it leaves keeps working.
        socket.projectId = next.project.id;
        registry.active = next.project.id;
        saveRegistry();
        send(socket, snapshot(next));
      }
    }
    if (message.type === 'addProject') {
      const problem = addProject(field('name', 60), field('path', 400), field('jiraKey', 20));
      if (problem) notice(problem);
      else {
        socket.projectId = registry.active;
        for (const client of sockets.clients) send(client, snapshot(viewed(client)));
      }
    }
  });
});

// Optional daily routines for every open project, at the times set in config.json ("09:00").
// Each runs once a day, within the hour after its time, so opening the office late does not fire it.
setInterval(() => {
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  for (const [kind, setting] of [['standup', 'standupTime'], ['endOfDay', 'endOfDayTime']]) {
    const match = /^(\d{1,2}):(\d{2})$/.exec(config.routines?.[setting] || '');
    if (!match) continue;
    const due = Number(match[1]) * 60 + Number(match[2]);
    if (minutes < due || minutes >= due + 60) continue;
    for (const project of registry.projects) {
      const office = offices.get(project.id);
      if (office && office.lastRoutine[kind] !== office.today()) office.routine(kind);
    }
  }
}, 30000);

server.listen(port, '127.0.0.1', () => {
  console.log(`Virtual office open at http://localhost:${port}${process.env.OFFICE_DEMO === '1' ? ' (demo mode: no real agents)' : ''}`);
});
