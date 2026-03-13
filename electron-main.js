import { app, BrowserWindow } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;
let serverProcess;

let serverLogs = "";

function startServer() {
  const serverPath = path.join(app.getAppPath(), 'server.ts');
  
  const env = { 
    ...process.env, 
    NODE_ENV: 'production',
    ELECTRON_RUN_AS_NODE: '1',
    SystemRoot: process.env.SystemRoot || 'C:\\Windows',
    COMSPEC: process.env.COMSPEC || 'C:\\Windows\\system32\\cmd.exe'
  };

  const systemPath = process.platform === 'win32' 
    ? `C:\\Windows\\System32;C:\\Windows;C:\\Windows\\System32\\Wbem;${process.env.PATH || ''}`
    : process.env.PATH;
  
  env.PATH = systemPath;
  env.Path = systemPath;

  const tsxPath = path.join(app.getAppPath(), 'node_modules', 'tsx', 'dist', 'cli.mjs');
  const nodePath = process.execPath;

  serverLogs += `App Path: ${app.getAppPath()}\n`;
  serverLogs += `Node Path: ${nodePath}\n`;
  serverLogs += `TSX Path: ${tsxPath}\n`;
  serverLogs += `Server Path: ${serverPath}\n`;

  serverProcess = spawn(nodePath, [tsxPath, serverPath], {
    env,
    shell: false, // Nao precisamos de shell se usarmos o executavel direto
    cwd: app.getAppPath(),
    windowsHide: true 
  });

  serverProcess.stdout.on('data', (data) => {
    const msg = data.toString();
    console.log(`[Servidor]: ${msg}`);
    serverLogs += msg + "\n";
  });
  
  serverProcess.stderr.on('data', (data) => {
    const msg = data.toString();
    console.error(`[Erro]: ${msg}`);
    serverLogs += "ERRO: " + msg + "\n";
  });
  
  serverProcess.on('error', (err) => {
    serverLogs += "FALHA FATAL: " + err.message + "\n";
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    title: "Gestão Jurídica",
    autoHideMenuBar: true,
    icon: path.join(app.getAppPath(), 'dist', 'favicon.ico'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    },
    show: false
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  const loadURL = (attempts = 0) => {
    mainWindow.loadURL('http://localhost:3000').catch(() => {
      if (attempts > 15) {
        const escapedLogs = serverLogs.replace(/`/g, '\\`').replace(/\n/g, '<br>');
        mainWindow.webContents.executeJavaScript(`
          if (document.body) {
            document.body.innerHTML = \`
              <div style="padding: 40px; font-family: sans-serif; text-align: center; color: #333; max-width: 800px; margin: 0 auto;">
                <h1 style="color: #e11d48;">O Sistema não carregou</h1>
                <p>O servidor interno (banco de dados) não respondeu após várias tentativas.</p>
                
                <div style="text-align: left; background: #f1f1f1; padding: 15px; border-radius: 8px; margin: 20px 0; font-family: monospace; font-size: 12px; max-height: 200px; overflow-y: auto;">
                  <strong>Logs do Servidor:</strong><br>
                  \${escapedLogs || 'Nenhum log gerado.'}
                </div>

                <p style="font-size: 14px; color: #666;">
                  <strong>Dicas para resolver:</strong><br>
                  1. Verifique se o Node.js está instalado no seu PC.<br>
                  2. Tente fechar o programa e abrir novamente.
                </p>
                
                <button onclick="window.location.reload()" style="padding: 12px 24px; background: #1a1a1a; color: white; border: none; border-radius: 6px; cursor: pointer; margin-top: 20px; font-weight: bold;">Tentar Novamente</button>
              </div>
            \`;
          }
        `);
      } else {
        mainWindow.webContents.executeJavaScript(`
          if (document.body && !document.body.innerHTML.includes('O Sistema não carregou')) {
            document.body.innerHTML = \`
              <div style="height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; font-family: sans-serif; background: #F8F9FA; color: #1A1A1A;">
                <div style="width: 40px; height: 40px; border: 3px solid #f3f3f3; border-top: 3px solid #1A1A1A; border-radius: 50%; animation: spin 1s linear infinite; margin-bottom: 20px;"></div>
                <h2 style="margin-top: 20px; font-weight: 500;">Iniciando Gestão Jurídica...</h2>
                <p style="font-size: 14px; color: #666;">Preparando banco de dados local.</p>
                <style>
                  @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
                </style>
              </div>
            \`;
          }
        `);
      }
      setTimeout(() => loadURL(attempts + 1), 1000);
    });
  };

  loadURL();

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.on('ready', () => {
  startServer();
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('quit', () => {
  if (serverProcess) {
    serverProcess.kill();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});
