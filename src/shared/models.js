const CHAT_THEMES = ["light", "dark", "custom"];
const ANIMATION_LEVELS = ["low", "medium", "high"];
const MESSAGE_TYPES = ["text", "image", "file", "reminder", "widget"];

function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseTimestamp(value, fieldName) {
  if (value === undefined || value === null) {
    return Date.now();
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${fieldName} must be a positive timestamp.`);
  }

  return Math.trunc(parsed);
}

function validateChatInput(input) {
  if (input !== undefined && !isObject(input)) {
    throw new Error("createChat payload must be an object.");
  }

  const title = typeof input?.title === "string" && input.title.trim().length > 0
    ? input.title.trim()
    : "New Chat";

  return {
    title,
    isLocked: Boolean(input?.isLocked),
    createdAt: parseTimestamp(input?.createdAt, "createdAt"),
  };
}

function validateMessageInput(payload) {
  if (!isObject(payload)) {
    throw new Error("sendMessage payload must be an object.");
  }

  const { chatId, message } = payload;

  if (typeof chatId !== "string" || chatId.length === 0) {
    throw new Error("chatId is required.");
  }
  if (!isObject(message)) {
    throw new Error("message is required.");
  }
  if (!MESSAGE_TYPES.includes(message.type)) {
    throw new Error(`message.type must be one of: ${MESSAGE_TYPES.join(", ")}.`);
  }

  const content = message.content;
  if (content === undefined || content === null) {
    throw new Error("message.content is required.");
  }

  return {
    chatId,
    message: {
      type: message.type,
      content,
      createdAt: parseTimestamp(message.createdAt, "message.createdAt"),
    },
  };
}

function validateReminderInput(payload) {
  if (!isObject(payload)) {
    throw new Error("createReminder payload must be an object.");
  }
  if (typeof payload.messageId !== "string" || payload.messageId.length === 0) {
    throw new Error("messageId is required.");
  }

  return {
    messageId: payload.messageId,
    triggerAt: parseTimestamp(payload.time, "time"),
  };
}

function validateSearchInput(payload) {
  if (!isObject(payload)) {
    throw new Error("searchMessages payload must be an object.");
  }

  const query = typeof payload.query === "string" ? payload.query.trim() : "";
  const from = payload.dateRange?.from ? parseTimestamp(payload.dateRange.from, "dateRange.from") : null;
  const to = payload.dateRange?.to ? parseTimestamp(payload.dateRange.to, "dateRange.to") : null;

  if (!query && !from && !to) {
    throw new Error("Provide a query or dateRange.");
  }
  if (from && to && from > to) {
    throw new Error("dateRange.from must be before dateRange.to.");
  }

  return { query, from, to };
}

function validateSettingsInput(input) {
  if (!isObject(input)) {
    throw new Error("settings payload must be an object.");
  }
  if (!CHAT_THEMES.includes(input.theme)) {
    throw new Error(`theme must be one of: ${CHAT_THEMES.join(", ")}.`);
  }
  if (typeof input.accentColor !== "string" || !/^#[0-9A-Fa-f]{6}$/.test(input.accentColor)) {
    throw new Error("accentColor must be a #RRGGBB value.");
  }
  if (!ANIMATION_LEVELS.includes(input.animationLevel)) {
    throw new Error(`animationLevel must be one of: ${ANIMATION_LEVELS.join(", ")}.`);
  }
}

module.exports = {
  CHAT_THEMES,
  ANIMATION_LEVELS,
  MESSAGE_TYPES,
  validateChatInput,
  validateMessageInput,
  validateReminderInput,
  validateSearchInput,
  validateSettingsInput,
};
