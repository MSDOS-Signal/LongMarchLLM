const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');

// Icon path for windows
const iconPath = path.join(__dirname, '../star.png');

let launcherWindow;
let mainWindow;
let goServerProcess;
let viteProcess;
let serverLogs = [];
let serverStats = {
  startTime: null,
};

// ========== Launcher Window (Control Panel) ==========
function createLauncherWindow() {
  launcherWindow = new BrowserWindow({
    width: 1100,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    frame: true,
    title: '长征AI大模型2.0',
    icon: iconPath,
    backgroundColor: '#0a0a12',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  if (process.env.NODE_ENV === 'development') {
    launcherWindow.loadURL('http://localhost:5173/launcher.html');
  } else {
    launcherWindow.loadFile(path.join(__dirname, '../dist/launcher.html'));
  }

  launcherWindow.on('closed', () => {
    launcherWindow = null;
  });
}

// ========== Main Chat Window ==========
function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    frame: true,
    title: '长征AI大模型2.0',
    backgroundColor: '#0D0D1A',
    icon: iconPath,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      devTools: false,
    },
  });

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ========== Go Server Management ==========
function startGoServer() {
  if (goServerProcess) {
    return { success: false, message: 'Server already running' };
  }

  const isPackaged = app.isPackaged;
  const goExeName = process.platform === 'win32' ? 'LongMarchLLM.exe' : 'LongMarchLLM';
  const goExePath = isPackaged 
    ? path.join(process.resourcesPath, goExeName) 
    : path.join(__dirname, '..', goExeName);

  console.log('[Go Server] Attempting to start:', goExePath);
  if (!fs.existsSync(goExePath)) {
    console.error('[Go Server] Executable not found at:', goExePath);
    return { success: false, message: 'Server executable not found' };
  }

  serverLogs = [];
  serverStats.startTime = new Date().toISOString();

  goServerProcess = spawn(goExePath, {
    env: {
      ...process.env,
      GLM_API_KEY: '2be068073af645ab97687437aab9951a.i6VhfEp51k14iQ5D',
      DEFAULT_MODEL: 'glm-4-flash',
      GLM_BASE_URL: 'https://open.bigmodel.cn/api/paas/v4',
      SERVER_PORT: '8080',
    },
    cwd: isPackaged ? process.resourcesPath : path.join(__dirname, '..'),
    detached: false,
  });

  goServerProcess.stdout.on('data', (data) => {
    const lines = data.toString().split('\n').filter(l => l.trim());
    lines.forEach(line => {
      const timestamp = new Date().toLocaleTimeString('en-US', { hour12: false });
      const entry = `[${timestamp}] [STDOUT] ${line.trim()}`;
      serverLogs.push(entry);
      if (serverLogs.length > 5000) serverLogs.shift();
    });
    if (launcherWindow) {
      launcherWindow.webContents.send('server-logs', serverLogs.slice(-100));
    }
  });

  goServerProcess.stderr.on('data', (data) => {
    const lines = data.toString().split('\n').filter(l => l.trim());
    lines.forEach(line => {
      const timestamp = new Date().toLocaleTimeString('en-US', { hour12: false });
      const entry = `[${timestamp}] [STDERR] ${line.trim()}`;
      serverLogs.push(entry);
      if (serverLogs.length > 5000) serverLogs.shift();
    });
    if (launcherWindow) {
      launcherWindow.webContents.send('server-logs', serverLogs.slice(-100));
    }
  });

  goServerProcess.on('error', (err) => {
    console.error('Failed to start Go server:', err);
    goServerProcess = null;
  });

  goServerProcess.on('exit', (code) => {
    console.log(`Go server exited with code ${code}`);
    goServerProcess = null;
    if (launcherWindow) {
      launcherWindow.webContents.send('server-stopped');
    }
    if (mainWindow) {
      mainWindow.webContents.send('server-stopped');
    }
  });

  return { success: true };
}

function stopGoServer() {
  if (!goServerProcess) {
    return { success: false, message: 'Server not running' };
  }

  goServerProcess.kill();
  goServerProcess = null;
  return { success: true };
}

function isServerRunning() {
  return goServerProcess !== null && goServerProcess !== undefined && !goServerProcess.killed;
}

// ========== Vite Dev Server (auto-started in development mode) ==========
function startViteServer() {
  return new Promise((resolve) => {
    if (process.env.NODE_ENV !== 'development') {
      resolve();
      return;
    }

    // Check if Vite is already running
    http.get('http://localhost:5173', (res) => {
      console.log('[Vite] Already running on port 5173');
      res.destroy();
      resolve();
    }).on('error', () => {
      // Vite not running, start it
      console.log('[Vite] Starting Vite dev server...');
      const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
      viteProcess = spawn(npmCmd, ['run', 'dev', '--', '--port', '5173'], {
        cwd: path.join(__dirname, '..'),
        shell: true,
        stdio: 'pipe',
        env: { ...process.env, NODE_ENV: 'development' },
      });

      viteProcess.stdout.on('data', (data) => {
        const output = data.toString();
        console.log('[VITE]', output.trim());
      });

      viteProcess.stderr.on('data', (data) => {
        const output = data.toString();
        console.error('[VITE ERR]', output.trim());
        if (output.includes('address already in use')) {
          resolve(); // Vite is already running
        }
      });

      viteProcess.on('error', (err) => {
        console.error('Failed to start Vite:', err);
        resolve(); // Continue anyway
      });

      // Wait for Vite to be ready
      let attempts = 0;
      const checkVite = () => {
        attempts++;
        http.get('http://localhost:5173', (res) => {
          res.destroy();
          console.log('[Vite] Ready!');
          resolve();
        }).on('error', () => {
          if (attempts >= 40) {
            console.warn('[Vite] Timeout waiting for Vite, loading anyway');
            resolve();
          } else {
            setTimeout(checkVite, 500);
          }
        });
      };
      checkVite();
    });
  });
}

// ========== IPC Handlers ==========
ipcMain.handle('launcher:status', async () => {
  return { running: isServerRunning(), startTime: serverStats.startTime };
});

ipcMain.handle('launcher:start', () => {
  return startGoServer();
});

ipcMain.handle('launcher:stop', () => {
  return stopGoServer();
});

ipcMain.handle('launcher:logs', () => {
  return serverLogs.slice(-500);
});

ipcMain.handle('launcher:stats', async () => {
  if (!isServerRunning()) {
    return null;
  }
  try {
    const fetch = (await import('node-fetch')).default;
    const res = await fetch('http://localhost:8080/stats', { timeout: 5000 });
    return await res.json();
  } catch (e) {
    return null;
  }
});

ipcMain.handle('chat:status', async () => {
  return { running: isServerRunning() };
});

ipcMain.handle('launcher:open-chat', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.focus();
  } else {
    createMainWindow();
  }
  return { success: true };
});

ipcMain.handle('get-api-config', () => ({
  apiUrl: 'http://localhost:8080',
  apiKey: '2be068073af645ab97687437aab9951a.i6VhfEp51k14iQ5D',
}));

// ========== App Lifecycle ==========
app.whenReady().then(async () => {
  // Remove default menu bar
  Menu.setApplicationMenu(null);

  // In development mode, start Vite dev server automatically
  if (process.env.NODE_ENV === 'development') {
    await startViteServer();
  }

  createLauncherWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createLauncherWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (goServerProcess) {
    goServerProcess.kill();
  }
  if (viteProcess) {
    viteProcess.kill();
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('quit', () => {
  if (goServerProcess) {
    goServerProcess.kill();
  }
  if (viteProcess) {
    viteProcess.kill();
  }
});
