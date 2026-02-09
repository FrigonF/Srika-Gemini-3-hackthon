const { app, BrowserWindow, ipcMain, Tray, Menu, globalShortcut } = require('electron');
const path = require('path');
const { powerSaveBlocker } = require('electron');

// Prevent app from suspended when in background
powerSaveBlocker.start('prevent-app-suspension');

let tray = null;
let win = null;
let overlayWin = null;

function createOverlayWindow() {
    const { screen } = require('electron');
    const primaryDisplay = screen.getPrimaryDisplay();
    const { width } = primaryDisplay.workAreaSize;

    const overlayWidth = 500;
    const overlayHeight = 200;
    const padding = 20;

    overlayWin = new BrowserWindow({
        width: overlayWidth,
        height: overlayHeight,
        x: width - overlayWidth - padding,
        y: padding,
        transparent: true,
        frame: false,
        alwaysOnTop: true,
        focusable: false,
        hasShadow: false,
        skipTaskbar: true,
        resizable: false,
        show: false,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        }
    });

    overlayWin.setIgnoreMouseEvents(true, { forward: true });

    overlayWin.once('ready-to-show', () => {
        overlayWin.setAlwaysOnTop(true, "screen-saver");
        overlayWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
        overlayWin.showInactive();
        overlayWin.moveTop();

        // Reinforce top level after a short delay to override game taking over
        setTimeout(() => {
            if (overlayWin && !overlayWin.isDestroyed()) {
                overlayWin.setAlwaysOnTop(true, "screen-saver");
                overlayWin.moveTop();
            }
        }, 1000);
    });

    if (app.isPackaged) {
        overlayWin.loadURL(`file://${path.join(__dirname, '../dist/index.html')}#overlay`);
    } else {
        overlayWin.loadURL('http://localhost:3001#overlay');
    }

    overlayWin.on('closed', () => {
        overlayWin = null;
    });
}

function createWindow() {
    win = new BrowserWindow({
        width: 1280,
        height: 800,
        backgroundColor: '#1a1d2e',
        frame: false, // COMPLETELY HIDE NATIVE FRAME AND CONTROLS
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js'),
            backgroundThrottling: false // CRITICAL: Run full speed in background
        },
        icon: path.join(__dirname, '../resources/icon.png')
    });

    // Sync Overlay State IPC
    ipcMain.on('sync-overlay', (event, data) => {
        if (overlayWin && !overlayWin.isDestroyed()) {
            overlayWin.webContents.send('overlay:update', data);
        }
    });

    // Create overlay window as well
    createOverlayWindow();

    // Window Control Handlers
    ipcMain.on('window-minimize', () => {
        // Option B: Minimize to Tray behavior
        win.hide();
        if (tray) {
            tray.displayBalloon({
                title: "SRIKA Running in Background",
                content: "Gesture Engine is active. Double-click tray icon to restore."
            });
        }
    });

    ipcMain.on('window-maximize', () => {
        if (win.isMaximized()) win.unmaximize();
        else win.maximize();
    });
    ipcMain.on('window-close', () => {
        // App close (Quit Engine)
        win.close();
    });

    // Unified Input Handler (Compliance-First)
    let pythonExecutable = 'python';
    let pythonArgs = [path.join(__dirname, 'input_bridge.py')];
    let spawnOptions = { shell: false };

    // FILE LOGGING (DEBUGGING)
    const logPath = path.join(app.getPath('documents'), 'srika_hackathon_debug.log');
    function logToFile(msg) {
        try {
            const timestamp = new Date().toISOString();
            const line = `[${timestamp}] ${msg}\n`;
            require('fs').appendFileSync(logPath, line);
            console.log(msg); // Keep console for dev
        } catch (e) {
            console.error("Log failed", e);
        }
    }

    // Clear log on startup
    if (require('fs').existsSync(logPath)) require('fs').unlinkSync(logPath);
    logToFile("=== SRIKA HACKATHON DEBUG LOG START ===");

    if (app.isPackaged) {
        // In production, the scripts are in resources/engine/
        const enginePath = path.join(process.resourcesPath, 'engine');
        const bridgePath = path.join(enginePath, 'input_bridge.py');

        pythonExecutable = 'py'; // PRIORITIZE PY LAUNCHER
        pythonArgs = [bridgePath];
        spawnOptions = {
            cwd: enginePath,
            shell: false // SAFE ARGUMENT PASSING (Fixes "C:\Program Files" space issue)
        };

        logToFile(`[Main] Packaged Mode: Host Python (py launcher)`);
        logToFile(`[Main] Engine Root: ${enginePath}`);
        logToFile(`[Main] Bridge Script: ${bridgePath}`); // Will be passed safely now
    }

    let pythonProcess;
    function startPythonBridge() {
        logToFile(`[Main] Spawning bridge: ${pythonExecutable} ${pythonArgs.join(' ')}`);
        logToFile(`[Main] CWD: ${spawnOptions.cwd || process.cwd()}`);

        try {
            pythonProcess = require('child_process').spawn(pythonExecutable, pythonArgs, spawnOptions);

            pythonProcess.on('error', (err) => {
                logToFile(`[Main] CRITICAL: Bridge Spawn Failed: ${err.message}`);
                // Fallback to 'python' if 'py' is missing
                if (err.code === 'ENOENT' && pythonExecutable === 'py') {
                    logToFile("[Main] 'py' launcher not found. Retrying with 'python'...");
                    pythonExecutable = 'python';
                    startPythonBridge(); // Recursive retry
                }
            });

            // LOG ALL PYTHON OUTPUT
            if (pythonProcess.stdout) {
                pythonProcess.stdout.on('data', (data) => {
                    logToFile(`[Bridge] ${data.toString().trim()}`);
                });
            }
            if (pythonProcess.stderr) {
                pythonProcess.stderr.on('data', (data) => {
                    // Check for Store Stub error
                    const msg = data.toString().trim();
                    logToFile(`[Bridge ERR] ${msg}`);
                    if (msg.includes("Windows Store") || msg.includes("not found")) {
                        logToFile("[Main] DETECTED STORE STUB. Tip: Manage App Execution Aliases in Windows Settings.");
                    }
                });
            }

            attachHandlers(pythonProcess);
        } catch (err) {
            logToFile(`[Main] EXCEPTION spawning bridge: ${err}`);
        }
    }

    function attachHandlers(process) {
        if (!process) return;
        process.stdout.on('data', (data) => {
            const lines = data.toString().trim().split(/\r?\n/);
            lines.forEach(line => {
                const message = line.trim();
                if (!message) return;

                console.log(`[Python] ${message}`);

                // Parse Admin Status
                if (message.startsWith('ADMIN_STATUS:')) {
                    const isAdmin = message.split(':')[1] === 'TRUE';
                    if (win && !win.isDestroyed()) {
                        win.webContents.send('admin-status', isAdmin);
                    }
                }

                // Parse Steam Input Status
                if (message.startsWith('STEAM_INPUT_STATUS:')) {
                    const status = message.split(':')[1];
                    if (win && !win.isDestroyed()) {
                        win.webContents.send('steam-status', status);
                    }
                }

                // Parse Tekken Detection
                if (message.startsWith('TEKKEN_STATUS:')) {
                    const status = message.split(':')[1];
                    if (win && !win.isDestroyed()) {
                        win.webContents.send('tekken-status', status);
                    }
                }

                // Parse Sidecar Gesture Actions (Relay to UI)
                if (message.startsWith('G_ACTION:')) {
                    const tokens = message.split(':')[1].split(',');
                    if (win && !win.isDestroyed()) {
                        win.webContents.send('sidecar-action', tokens);
                    }
                }
            });
        });

        pythonProcess.stderr.on('data', (data) => console.error(`[Python Error] ${data}`));

        pythonProcess.on('close', (code) => {
            console.log(`[Python] Process exited with code ${code}`);
        });
    }

    // Start initial bridge
    startPythonBridge();

    // Input IPC Handler (Send commands to Python)
    ipcMain.on('trigger-key', (event, key) => {
        if (pythonProcess && pythonProcess.stdin) {
            pythonProcess.stdin.write(key + '\n');
        }
    });

    // NEW UNIFIED INPUT CHANNEL (Multi-Intent Support)
    ipcMain.on('input-update', (event, intents) => {
        if (pythonProcess && pythonProcess.stdin) {
            // protocol: CSV string or "idle"
            const cmd = (intents && intents.length > 0) ? intents.join(',') : "idle";
            try {
                pythonProcess.stdin.write(cmd + '\n');
            } catch (e) {
                console.error(`[Main] Write to Python failed: ${e}`);
            }
        }
    });

    ipcMain.on('set-game-mode', (event, isGameMode) => {
        if (pythonProcess && pythonProcess.stdin) {
            const mode = isGameMode ? 'GAME' : 'NORMAL';
            pythonProcess.stdin.write(`SET_MODE:${mode}\n`);
        }
    });

    // Load initial window
    if (app.isPackaged) {
        win.loadFile(path.join(__dirname, '../dist/index.html'));
    } else {
        win.loadURL('http://localhost:3001');
    }


    // System Tray Creation
    tray = new Tray(path.join(__dirname, '../resources/icon.png'));
    const contextMenu = Menu.buildFromTemplate([
        { label: 'Show SRIKA', click: () => win.show() },
        { label: 'Exit', click: () => app.quit() }
    ]);
    tray.setToolTip('SRIKA Motion Engine');
    tray.setContextMenu(contextMenu);

    tray.on('double-click', () => {
        win.show();
    });

    win.on('closed', () => {
        pythonProcess.kill();
        win = null;
    });
}

app.whenReady().then(() => {
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
