const { randomUUID } = require("node:crypto");
const { getDatabase } = require("./database");

function mapChatRow(row) {
  return {
    id: row.id,
    title: row.title,
    isLocked: Boolean(row.is_locked),
    createdAt: row.created_at,
    lastMessageAt: row.last_message_at,
  };
}

function mapMessageRow(row) {
  return {
    id: row.id,
    chatId: row.chat_id,
    type: row.type,
    content: JSON.parse(row.content),
    createdAt: row.created_at,
  };
}

function mapReminderRow(row) {
  return {
    id: row.id,
    messageId: row.message_id,
    triggerAt: row.trigger_at,
    triggered: Boolean(row.triggered),
  };
}

function createChat(input) {
  const db = getDatabase();
  const id = randomUUID();
  db.prepare(
    "INSERT INTO chats (id, title, is_locked, created_at) VALUES (?, ?, ?, ?)"
  ).run(id, input.title, input.isLocked ? 1 : 0, input.createdAt);

  const row = db.prepare("SELECT * FROM chats WHERE id = ?").get(id);
  return mapChatRow({ ...row, last_message_at: row.created_at });
}

function getChats() {
  const db = getDatabase();
  const rows = db.prepare(`
    SELECT c.id, c.title, c.is_locked, c.created_at, COALESCE(MAX(m.created_at), c.created_at) AS last_message_at
    FROM chats c
    LEFT JOIN messages m ON m.chat_id = c.id
    GROUP BY c.id
    ORDER BY last_message_at DESC, c.created_at DESC
  `).all();

  return rows.map(mapChatRow);
}

function sendMessage(input) {
  const db = getDatabase();
  const chatExists = db.prepare("SELECT 1 FROM chats WHERE id = ?").get(input.chatId);
  if (!chatExists) {
    throw new Error("Chat not found.");
  }

  const id = randomUUID();
  const serializedContent = JSON.stringify(input.message.content);

  db.prepare(`
    INSERT INTO messages (id, chat_id, type, content, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, input.chatId, input.message.type, serializedContent, input.message.createdAt);

  const row = db.prepare("SELECT * FROM messages WHERE id = ?").get(id);
  return mapMessageRow(row);
}

function getMessages(chatId) {
  const db = getDatabase();
  const rows = db.prepare(`
    SELECT id, chat_id, type, content, created_at
    FROM messages
    WHERE chat_id = ?
    ORDER BY created_at ASC, rowid ASC
  `).all(chatId);

  return rows.map(mapMessageRow);
}

function searchMessages(input) {
  const db = getDatabase();
  const conditions = [];
  const values = [];

  if (input.from) {
    conditions.push("m.created_at >= ?");
    values.push(input.from);
  }
  if (input.to) {
    conditions.push("m.created_at <= ?");
    values.push(input.to);
  }

  const whereClause = conditions.length > 0 ? ` AND ${conditions.join(" AND ")}` : "";

  if (input.query) {
    const rows = db.prepare(`
      SELECT m.id, m.chat_id, m.type, m.content, m.created_at
      FROM messages_fts f
      INNER JOIN messages m ON m.rowid = f.rowid
      WHERE f.content MATCH ?${whereClause}
      ORDER BY m.created_at DESC
      LIMIT 200
    `).all(input.query, ...values);

    return rows.map(mapMessageRow);
  }

  const rows = db.prepare(`
    SELECT m.id, m.chat_id, m.type, m.content, m.created_at
    FROM messages m
    WHERE 1=1 ${whereClause}
    ORDER BY m.created_at DESC
    LIMIT 200
  `).all(...values);

  return rows.map(mapMessageRow);
}

function createReminder(input) {
  const db = getDatabase();
  const message = db.prepare("SELECT id FROM messages WHERE id = ?").get(input.messageId);
  if (!message) {
    throw new Error("Message not found.");
  }

  const id = randomUUID();
  db.prepare(`
    INSERT INTO reminders (id, message_id, trigger_at, triggered)
    VALUES (?, ?, ?, 0)
  `).run(id, input.messageId, input.triggerAt);

  const row = db.prepare("SELECT * FROM reminders WHERE id = ?").get(id);
  return mapReminderRow(row);
}

function getDueReminders(nowTimestamp) {
  const db = getDatabase();
  const rows = db.prepare(`
    SELECT r.id, r.message_id, r.trigger_at, r.triggered, m.chat_id, m.content
    FROM reminders r
    INNER JOIN messages m ON m.id = r.message_id
    WHERE r.triggered = 0 AND r.trigger_at <= ?
    ORDER BY r.trigger_at ASC
    LIMIT 100
  `).all(nowTimestamp);

  return rows.map((row) => ({
    id: row.id,
    messageId: row.message_id,
    triggerAt: row.trigger_at,
    triggered: Boolean(row.triggered),
    chatId: row.chat_id,
    messageContent: JSON.parse(row.content),
  }));
}

function markReminderTriggered(reminderId) {
  const db = getDatabase();
  db.prepare("UPDATE reminders SET triggered = 1 WHERE id = ?").run(reminderId);
}

function getRemindersByChat(chatId) {
  const db = getDatabase();
  const rows = db.prepare(`
    SELECT r.id, r.message_id, r.trigger_at, r.triggered
    FROM reminders r
    INNER JOIN messages m ON m.id = r.message_id
    WHERE m.chat_id = ?
    ORDER BY r.trigger_at DESC
  `).all(chatId);
  return rows.map(mapReminderRow);
}

function renameChat(chatId, title) {
  const db = getDatabase();
  const exists = db.prepare("SELECT id FROM chats WHERE id = ?").get(chatId);
  if (!exists) {
    throw new Error("Chat not found.");
  }
  db.prepare("UPDATE chats SET title = ? WHERE id = ?").run(title, chatId);
  const row = db.prepare("SELECT * FROM chats WHERE id = ?").get(chatId);
  return mapChatRow({ ...row, last_message_at: row.created_at });
}

function deleteChat(chatId) {
  const db = getDatabase();
  const exists = db.prepare("SELECT id FROM chats WHERE id = ?").get(chatId);
  if (!exists) {
    throw new Error("Chat not found.");
  }
  db.prepare("DELETE FROM chats WHERE id = ?").run(chatId);
}

function getSettings() {
  const db = getDatabase();
  const row = db.prepare(`
    SELECT theme, accent_color, animation_level
    FROM settings
    WHERE id = 1
  `).get();
  return {
    theme: row.theme,
    accentColor: row.accent_color,
    animationLevel: row.animation_level,
  };
}

function updateSettings(input) {
  const db = getDatabase();
  db.prepare(`
    UPDATE settings
    SET theme = ?, accent_color = ?, animation_level = ?
    WHERE id = 1
  `).run(input.theme, input.accentColor, input.animationLevel);
  return getSettings();
}

module.exports = {
  createChat,
  getChats,
  sendMessage,
  getMessages,
  searchMessages,
  createReminder,
  getDueReminders,
  markReminderTriggered,
  getRemindersByChat,
  renameChat,
  deleteChat,
  getSettings,
  updateSettings,
};
