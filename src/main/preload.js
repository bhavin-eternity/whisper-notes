const { contextBridge, ipcRenderer } = require("electron");

const api = {
  createChat: () => ipcRenderer.invoke("chat:create"),
  getChats: () => ipcRenderer.invoke("chat:list"),
  renameChat: (chatId, title) => ipcRenderer.invoke("chat:rename", { chatId, title }),
  deleteChat: (chatId) => ipcRenderer.invoke("chat:delete", { chatId }),
  sendMessage: (chatId, message) =>
    ipcRenderer.invoke("message:send", { chatId, message }),
  getMessages: (chatId) => ipcRenderer.invoke("message:list", { chatId }),
  searchMessages: (query, dateRange) =>
    ipcRenderer.invoke("message:search", { query, dateRange }),
  createReminder: (messageId, time) =>
    ipcRenderer.invoke("reminder:create", { messageId, time }),
  getReminders: (chatId) => ipcRenderer.invoke("reminder:list", { chatId }),
  getSettings: () => ipcRenderer.invoke("settings:get"),
  updateSettings: (settings) => ipcRenderer.invoke("settings:update", settings),
  pickAttachment: () => ipcRenderer.invoke("attachment:pick"),
  toggleFullscreen: () => ipcRenderer.invoke("window:toggle-fullscreen"),
  getFullscreenState: () => ipcRenderer.invoke("window:get-fullscreen"),
  onFullscreenChanged: (listener) => {
    if (typeof listener !== "function") {
      return () => {};
    }
    const channelListener = (_event, payload) => listener(payload);
    ipcRenderer.on("window:fullscreen-changed", channelListener);
    return () => ipcRenderer.removeListener("window:fullscreen-changed", channelListener);
  },
  onReminderNavigate: (listener) => {
    if (typeof listener !== "function") {
      return () => {};
    }
    const channelListener = (_event, payload) => listener(payload);
    ipcRenderer.on("reminder:navigate", channelListener);
    return () => ipcRenderer.removeListener("reminder:navigate", channelListener);
  },
  unlockChat: (chatId, pin) => ipcRenderer.invoke("chat:unlock", { chatId, pin }),
  exportChat: (chatId) => ipcRenderer.invoke("chat:export", { chatId }),
};

contextBridge.exposeInMainWorld("api", Object.freeze(api));
