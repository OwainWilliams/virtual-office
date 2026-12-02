import { spawn, execFile } from 'node:child_process';

// The terminal behind your name tag. It runs one command at a time in the project folder and streams what
// it prints. It is not interactive: a command that waits for you to type will just sit there until you stop it.

const ESCAPE = String.fromCharCode(27);
const ANSI = new RegExp(`${ESCAPE}\\[[0-9;?]*[ -/]*[@-~]`, 'g');

// Claude Code's own slash commands only exist inside a Claude session. These are the ones that have a
// command-line equivalent, so /login and friends work here too.
const SLASH = {
  login: 'claude auth login',
  logout: 'claude auth logout',
  status: 'claude auth status',
  mcp: 'claude mcp list',
  plugins: 'claude plugin list',
  doctor: 'claude doctor',
  update: 'claude update',
  version: 'claude --version',
};

export const slashHelp = () =>
  [
    'Type any command and press Enter. It runs in the project folder and cannot ask you questions.',
    'Claude Code commands that work here: ' + Object.entries(SLASH).map(([name, command]) => `/${name} (${command})`).join(', ') + '.',
    'Other slash commands need a Claude session: open an agent from its name tag and type them there.',
  ].join('\n');

export class Terminal {
  /** emit(kind, text, code?) sends one event to the pages that are open. */
  constructor(emit) {
    this.emit = emit;
    this.child = null;
  }

  get busy() {
    return this.child !== null;
  }

  run(input, folder) {
    const text = String(input || '').trim();
    if (!text) return;
    if (this.child) {
      this.emit('out', 'Something is still running. Stop it first.\n');
      return;
    }
    let command = text;
    const slash = /^\/(\S+)\s*(.*)$/s.exec(text);
    if (slash) {
      const name = slash[1].toLowerCase();
      if (name === 'help') {
        this.emit('start', text);
        this.emit('out', slashHelp() + '\n');
        this.emit('exit', '', 0);
        return;
      }
      if (!SLASH[name]) {
        this.emit('start', text);
        this.emit('out', `/${name} is not a command-line command. ${slashHelp().split('\n').pop()}\n`);
        this.emit('exit', '', 1);
        return;
      }
      command = `${SLASH[name]} ${slash[2]}`.trim();
    }
    this.emit('start', command === text ? text : `${text}  →  ${command}`);
    const options = { cwd: folder, windowsHide: true, env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' } };
    const child =
      process.platform === 'win32'
        ? spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], options)
        : spawn(process.env.SHELL || '/bin/sh', ['-c', command], options);
    this.child = child;
    this.stopping = false;
    const forward = (chunk) => this.emit('out', chunk.toString('utf8').replace(ANSI, ''));
    child.stdout.on('data', forward);
    child.stderr.on('data', forward);
    child.stdin.end(); // nothing will ever be typed into it
    child.on('error', (error) => {
      this.emit('out', `Could not run that: ${error.message}\n`);
    });
    child.on('close', (code, signal) => {
      this.child = null;
      this.emit('exit', this.stopping || signal ? 'stopped' : '', code ?? 1);
    });
  }

  stop() {
    const child = this.child;
    if (!child) return;
    this.stopping = true;
    if (process.platform === 'win32') execFile('taskkill', ['/pid', String(child.pid), '/T', '/F'], () => {});
    else child.kill('SIGTERM');
  }
}
