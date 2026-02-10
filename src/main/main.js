const path = require("node:path");
const fs = require("node:fs");
const { app, BrowserWindow, Notification, ipcMain, dialog, Menu, Tray } = require("electron");
const { initializeDatabase } = require("./db/database");
const repository = require("./db/repository");
const {
  validateChatInput,
  validateMessageInput,
  validateReminderInput,
  validateSearchInput,
  validateSettingsInput,
} = require("../shared/models");

const isDev = !app.isPackaged;
let mainWindow = null;
let reminderTimer = null;
let appTray = null;
const runtimeLogPath = path.join(app.getPath("userData"), "runtime.log");
const localCacheDir = path.join(app.getPath("temp"), "windows-note-app-cache");
fs.mkdirSync(localCacheDir, { recursive: true });
app.commandLine.appendSwitch("disk-cache-dir", localCacheDir);
app.commandLine.appendSwitch("disable-gpu-shader-disk-cache");
app.commandLine.appendSwitch("disable-pinch");
const windowIconPath = path.join(__dirname, "../assets/icon.ico");

function resolveIconPath() {
  if (fs.existsSync(windowIconPath)) {
    return windowIconPath;
  }
  return undefined;
}

function writeRuntimeLog(level, message, details) {
  const entry = {
    at: new Date().toISOString(),
    level,
    message,
    details: details ?? null,
  };
  try {
    fs.appendFileSync(runtimeLogPath, `${JSON.stringify(entry)}\n`, "utf8");
  } catch {
    // Avoid recursive failures from logging.
  }
}

function sendFullscreenChanged() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }
  mainWindow.webContents.send("window:fullscreen-changed", {
    fullscreen: mainWindow.isFullScreen(),
  });
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 420,
    minHeight: 560,
    backgroundColor: "#ffffff",
    icon: resolveIconPath(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
      sandbox: true,
      devTools: isDev,
    },
  });

  mainWindow.loadFile(path.join(__dirname, "../../src/renderer/index.html"));
  // Keep renderer scale fixed and prevent Chromium zoom indicator overlays.
  mainWindow.webContents.on("before-input-event", (event, input) => {
    const key = String(input.key || "").toLowerCase();
    const hasZoomModifier = Boolean(input.control || input.meta);
    const zoomKeys = new Set(["+", "=", "-", "_", "0", "add", "subtract"]);
    if (hasZoomModifier && zoomKeys.has(key)) {
      event.preventDefault();
    }
  });
  mainWindow.webContents.setVisualZoomLevelLimits(1, 1).catch(() => {});

  if (isDev) {
    mainWindow.webContents.openDevTools({ mode: "detach" });
  }

  mainWindow.removeMenu();

  mainWindow.webContents.session.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false);
  });
  mainWindow.webContents.on("will-attach-webview", (event) => {
    event.preventDefault();
  });

  // Block arbitrary navigation and popup windows to reduce renderer abuse surface.
  mainWindow.webContents.on("will-navigate", (event) => {
    event.preventDefault();
  });
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  mainWindow.webContents.on("render-process-gone", (_event, details) => {
    writeRuntimeLog("error", "Renderer process terminated.", details);
  });
  mainWindow.on("unresponsive", () => {
    writeRuntimeLog("warn", "Main window became unresponsive.");
  });
  mainWindow.on("responsive", () => {
    writeRuntimeLog("info", "Main window recovered responsiveness.");
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
  mainWindow.on("enter-full-screen", sendFullscreenChanged);
  mainWindow.on("leave-full-screen", sendFullscreenChanged);

  return mainWindow;
}

function createTray() {
  const icon = resolveIconPath();
  if (!icon || appTray) {
    return;
  }

  appTray = new Tray(icon);
  appTray.setToolTip("Windows Note");
  appTray.on("click", () => {
    focusMainWindow();
  });
}

function notImplemented(method) {
  return {
    ok: false,
    error: {
      code: "NOT_IMPLEMENTED",
      message: `${method} is not implemented yet.`,
    },
  };
}

function ok(data) {
  return { ok: true, data };
}

function fail(code, message, details) {
  return {
    ok: false,
    error: {
      code,
      message,
      details: details ?? null,
    },
  };
}

function withErrorBoundary(handler) {
  return async (_event, payload) => {
    try {
      return await handler(payload);
    } catch (error) {
      return fail("INTERNAL_ERROR", "Unexpected error.", {
        message: String(error?.message ?? error),
      });
    }
  };
}

function asReminderBody(content) {
  if (typeof content === "string") {
    return content;
  }
  if (content && typeof content === "object" && typeof content.text === "string") {
    return content.text;
  }
  try {
    return JSON.stringify(content);
  } catch {
    return "Reminder from your note.";
  }
}

function focusMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
  }

  if (!mainWindow) {
    return;
  }

  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
}

function sendReminderNavigation(payload) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }
  if (mainWindow.webContents.isLoadingMainFrame()) {
    mainWindow.webContents.once("did-finish-load", () => {
      if (!mainWindow || mainWindow.isDestroyed()) {
        return;
      }
      mainWindow.webContents.send("reminder:navigate", payload);
    });
    return;
  }
  mainWindow.webContents.send("reminder:navigate", payload);
}

function startReminderScheduler() {
  const checkReminders = () => {
    const dueReminders = repository.getDueReminders(Date.now());

    dueReminders.forEach((reminder) => {
      if (Notification.isSupported()) {
        const notification = new Notification({
          title: "Note Reminder",
          body: asReminderBody(reminder.messageContent).slice(0, 120),
          silent: false,
        });

        notification.on("click", () => {
          focusMainWindow();
          sendReminderNavigation({
            chatId: reminder.chatId,
            messageId: reminder.messageId,
          });
        });

        notification.show();
      }

      repository.markReminderTriggered(reminder.id);
    });
  };

  checkReminders();
  reminderTimer = setInterval(checkReminders, 60 * 1000);
}

function getMimeTypeFromPath(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  const map = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".bmp": "image/bmp",
    ".pdf": "application/pdf",
    ".txt": "text/plain",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  };
  return map[extension] || "application/octet-stream";
}

async function pickAttachment() {
  const result = await dialog.showOpenDialog({
    properties: ["openFile"],
    filters: [
      { name: "Attachments", extensions: ["png", "jpg", "jpeg", "gif", "webp", "bmp", "pdf", "txt", "doc", "docx"] },
    ],
  });

  if (result.canceled || !result.filePaths[0]) {
    return null;
  }

  const selectedPath = result.filePaths[0];
  const fileName = path.basename(selectedPath);
  const mime = getMimeTypeFromPath(selectedPath);
  const stats = fs.statSync(selectedPath);
  const isImage = mime.startsWith("image/");
  const maxBytes = 20 * 1024 * 1024;
  if (stats.size > maxBytes) {
    throw new Error("Attachment exceeds 20MB size limit.");
  }

  if (isImage) {
    const base64 = fs.readFileSync(selectedPath).toString("base64");
    return {
      kind: "image",
      name: fileName,
      path: selectedPath,
      size: stats.size,
      mime,
      dataUrl: `data:${mime};base64,${base64}`,
    };
  }

  return {
    kind: "file",
    name: fileName,
    path: selectedPath,
    size: stats.size,
    mime,
  };
}

function registerIpcHandlers() {
  ipcMain.handle("chat:create", withErrorBoundary(async (payload) => {
    try {
      const input = validateChatInput(payload);
      const chat = repository.createChat(input);
      return ok(chat);
    } catch (error) {
      return fail("VALIDATION_ERROR", String(error.message));
    }
  }));

  ipcMain.handle("chat:list", withErrorBoundary(async () => ok(repository.getChats())));

  ipcMain.handle("chat:rename", withErrorBoundary(async (payload) => {
    const chatId = payload?.chatId;
    const title = typeof payload?.title === "string" ? payload.title.trim() : "";
    if (!chatId || !title) {
      return fail("VALIDATION_ERROR", "chatId and title are required.");
    }
    try {
      return ok(repository.renameChat(chatId, title));
    } catch (error) {
      if (String(error.message) === "Chat not found.") {
        return fail("NOT_FOUND", "Chat not found.");
      }
      return fail("INTERNAL_ERROR", "Failed to rename chat.");
    }
  }));

  ipcMain.handle("chat:delete", withErrorBoundary(async (payload) => {
    const chatId = payload?.chatId;
    if (typeof chatId !== "string" || chatId.length === 0) {
      return fail("VALIDATION_ERROR", "chatId is required.");
    }
    try {
      repository.deleteChat(chatId);
      return ok({ deleted: true });
    } catch (error) {
      if (String(error.message) === "Chat not found.") {
        return fail("NOT_FOUND", "Chat not found.");
      }
      return fail("INTERNAL_ERROR", "Failed to delete chat.");
    }
  }));

  ipcMain.handle("message:send", withErrorBoundary(async (payload) => {
    try {
      const input = validateMessageInput(payload);
      const message = repository.sendMessage(input);
      return ok(message);
    } catch (error) {
      if (String(error.message) === "Chat not found.") {
        return fail("NOT_FOUND", "Chat not found.");
      }
      return fail("VALIDATION_ERROR", String(error.message));
    }
  }));

  ipcMain.handle("message:list", withErrorBoundary(async (payload) => {
    const chatId = payload?.chatId;
    if (typeof chatId !== "string" || chatId.length === 0) {
      return fail("VALIDATION_ERROR", "chatId is required.");
    }
    return ok(repository.getMessages(chatId));
  }));

  ipcMain.handle("message:search", withErrorBoundary(async (payload) => {
    try {
      const input = validateSearchInput(payload);
      return ok(repository.searchMessages(input));
    } catch (error) {
      return fail("VALIDATION_ERROR", String(error.message));
    }
  }));

  ipcMain.handle("reminder:create", withErrorBoundary(async (payload) => {
    try {
      const input = validateReminderInput(payload);
      return ok(repository.createReminder(input));
    } catch (error) {
      if (String(error.message) === "Message not found.") {
        return fail("NOT_FOUND", "Message not found.");
      }
      return fail("VALIDATION_ERROR", String(error.message));
    }
  }));

  ipcMain.handle("reminder:list", withErrorBoundary(async (payload) => {
    const chatId = payload?.chatId;
    if (typeof chatId !== "string" || chatId.length === 0) {
      return fail("VALIDATION_ERROR", "chatId is required.");
    }
    return ok(repository.getRemindersByChat(chatId));
  }));

  ipcMain.handle("settings:get", withErrorBoundary(async () => ok(repository.getSettings())));

  ipcMain.handle("settings:update", withErrorBoundary(async (payload) => {
    try {
      validateSettingsInput(payload);
      return ok(repository.updateSettings(payload));
    } catch (error) {
      return fail("VALIDATION_ERROR", String(error.message));
    }
  }));

  ipcMain.handle("attachment:pick", withErrorBoundary(async () => {
    const attachment = await pickAttachment();
    return ok(attachment);
  }));
  ipcMain.handle("window:toggle-fullscreen", withErrorBoundary(async () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      return ok({ fullscreen: false });
    }
    mainWindow.setFullScreen(!mainWindow.isFullScreen());
    return ok({ fullscreen: mainWindow.isFullScreen() });
  }));
  ipcMain.handle("window:get-fullscreen", withErrorBoundary(async () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      return ok({ fullscreen: false });
    }
    return ok({ fullscreen: mainWindow.isFullScreen() });
  }));

  ipcMain.handle("chat:unlock", async () => notImplemented("unlockChat"));
  ipcMain.handle("chat:export", async () => notImplemented("exportChat"));
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  initializeDatabase(app.getPath("userData"));
  registerIpcHandlers();
  createMainWindow();
  createTray();
  startReminderScheduler();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

const singleInstanceLock = app.requestSingleInstanceLock();
if (!singleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    focusMainWindow();
  });
}

process.on("uncaughtException", (error) => {
  writeRuntimeLog("error", "Uncaught exception in main process.", {
    message: String(error?.message ?? error),
    stack: String(error?.stack ?? ""),
  });
});

process.on("unhandledRejection", (reason) => {
  writeRuntimeLog("error", "Unhandled rejection in main process.", {
    reason: String(reason),
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", () => {
  if (reminderTimer) {
    clearInterval(reminderTimer);
  }
  if (appTray) {
    appTray.destroy();
    appTray = null;
  }
});
