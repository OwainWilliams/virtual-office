import { app, BrowserWindow, Menu, dialog, shell, session } from 'electron';
import electronUpdater from 'electron-updater';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// The desktop app: the same server as `npm start`, shown in its own window. Settings, chats and
// pictures live in the user's app-data folder, so upgrading or reinstalling never touches them.

const { autoUpdater } = electronUpdater;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

if (!app.requestSingleInstanceLock()) app.quit(); // a second launch just focuses the first

const dataFolder = app.getPath('userData');
process.env.OFFICE_DATA = path.join(dataFolder, 'data');
process.env.OFFICE_LOCAL_CONFIG = path.join(dataFolder, 'config.local.json');

let port;
let window;
let quitting = false;

function freePort(start) {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once('error', () => resolve(freePort(start + 1)));
    probe.once('listening', () => probe.close(() => resolve(start)));
    probe.listen(start, '127.0.0.1');
  });
}

async function startServer() {
  let configured = 4700;
  try {
    configured = JSON.parse(fs.readFileSync(path.join(root, 'config.json'), 'utf8')).port || configured;
    configured = JSON.parse(fs.readFileSync(process.env.OFFICE_LOCAL_CONFIG, 'utf8')).port || configured;
  } catch {
    // no local settings yet
  }
  // If `npm start` or another copy already has the port, take the next free one.
  port = await freePort(Number(configured));
  process.env.PORT = String(port);
  await import(pathToFileURL(path.join(root, 'server', 'index.js')).href);
}

function openWindow() {
  window = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    title: 'Virtual Office',
    icon: path.join(root, 'build', 'icon.png'),
    backgroundColor: '#14161d',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true },
  });
  window.loadURL(`http://localhost:${port}`);
  // Links in the chat open in the normal browser, never inside the office window.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  window.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(`http://localhost:${port}`)) {
      event.preventDefault();
      if (/^https?:/.test(url)) shell.openExternal(url);
    }
  });
  window.on('close', async (event) => {
    if (quitting) return;
    let working = 0;
    try {
      working = (await (await fetch(`http://localhost:${port}/status`)).json()).working || 0;
    } catch {
      // server not answering: nothing to protect
    }
    if (!working) return;
    event.preventDefault();
    const { response } = await dialog.showMessageBox(window, {
      type: 'warning',
      buttons: ['Keep working', 'Quit anyway'],
      defaultId: 0,
      cancelId: 0,
      title: 'Agents are still working',
      message: `${working === 1 ? 'A team is' : `${working} teams are`} still working.`,
      detail: 'Closing the office stops them and abandons the work in progress.',
    });
    if (response === 1) {
      quitting = true;
      app.quit();
    }
  });
  window.on('closed', () => (window = null));
}

function checkForUpdates(manual) {
  if (!app.isPackaged) {
    if (manual) dialog.showMessageBox({ message: 'Updates are only checked in the installed app.' });
    return;
  }
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.removeAllListeners();
  autoUpdater.on('update-downloaded', async (info) => {
    const { response } = await dialog.showMessageBox({
      type: 'info',
      buttons: ['Restart now', 'Later'],
      defaultId: 0,
      cancelId: 1,
      message: `Virtual Office ${info.version} is ready.`,
      detail: 'Restart to finish updating. Your settings and chats are kept. If you choose Later it installs next time you close the app.',
    });
    if (response === 0) {
      quitting = true;
      autoUpdater.quitAndInstall();
    }
  });
  autoUpdater.on('update-not-available', () => manual && dialog.showMessageBox({ message: `You have the latest version (${app.getVersion()}).` }));
  autoUpdater.on('error', (error) => manual && dialog.showMessageBox({ type: 'error', message: 'Could not check for updates.', detail: String(error?.message || error).slice(0, 400) }));
  autoUpdater.checkForUpdates().catch(() => {});
}

function buildMenu() {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: 'Office',
        submenu: [
          { label: 'Check for updates…', click: () => checkForUpdates(true) },
          { label: 'Open settings and data folder', click: () => shell.openPath(dataFolder) },
          { label: 'Reload', accelerator: 'CmdOrCtrl+R', click: () => window?.reload() },
          { label: 'Zoom in', accelerator: 'CmdOrCtrl+=', click: () => window?.webContents.setZoomLevel(window.webContents.getZoomLevel() + 0.5) },
          { label: 'Zoom out', accelerator: 'CmdOrCtrl+-', click: () => window?.webContents.setZoomLevel(window.webContents.getZoomLevel() - 0.5) },
          { label: 'Actual size', accelerator: 'CmdOrCtrl+0', click: () => window?.webContents.setZoomLevel(0) },
          { type: 'separator' },
          { role: 'quit' },
        ],
      },
      { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    ]),
  );
}

app.on('second-instance', () => {
  if (!window) return;
  if (window.isMinimized()) window.restore();
  window.focus();
});
app.on('before-quit', () => (quitting = true));
app.on('window-all-closed', () => app.quit());

app.whenReady().then(async () => {
  // The page may show desktop notifications (a question for you); nothing else is granted.
  session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) => callback(permission === 'notifications'));
  buildMenu();
  try {
    await startServer();
  } catch (error) {
    dialog.showErrorBox('Virtual Office could not start', String(error?.stack || error));
    app.quit();
    return;
  }
  openWindow();
  setTimeout(() => checkForUpdates(false), 5000);
});
