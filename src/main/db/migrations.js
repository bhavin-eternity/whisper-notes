const MIGRATIONS = [
  {
    id: 1,
    name: "initial_schema",
    sql: `
      CREATE TABLE IF NOT EXISTS chats (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        is_locked INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        chat_id TEXT NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('text', 'image', 'file', 'reminder', 'widget')),
        content TEXT NOT NULL CHECK(json_valid(content)),
        created_at INTEGER NOT NULL,
        FOREIGN KEY(chat_id) REFERENCES chats(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_messages_chat_created_at
      ON messages(chat_id, created_at);

      CREATE TABLE IF NOT EXISTS reminders (
        id TEXT PRIMARY KEY,
        message_id TEXT NOT NULL,
        trigger_at INTEGER NOT NULL,
        triggered INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY(message_id) REFERENCES messages(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_reminders_trigger
      ON reminders(trigger_at, triggered);

      CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        theme TEXT NOT NULL CHECK(theme IN ('light', 'dark', 'custom')),
        accent_color TEXT NOT NULL,
        animation_level TEXT NOT NULL CHECK(animation_level IN ('low', 'medium', 'high'))
      );

      INSERT OR IGNORE INTO settings (id, theme, accent_color, animation_level)
      VALUES (1, 'light', '#4A90E2', 'medium');
    `,
  },
  {
    id: 2,
    name: "message_fts",
    sql: `
      CREATE VIRTUAL TABLE IF NOT EXISTS messages_fts USING fts5(
        message_id UNINDEXED,
        chat_id UNINDEXED,
        content
      );

      INSERT OR REPLACE INTO messages_fts (rowid, message_id, chat_id, content)
      SELECT rowid, id, chat_id, json_extract(content, '$')
      FROM messages;

      CREATE TRIGGER IF NOT EXISTS messages_ai
      AFTER INSERT ON messages BEGIN
        INSERT OR REPLACE INTO messages_fts (rowid, message_id, chat_id, content)
        VALUES (new.rowid, new.id, new.chat_id, json_extract(new.content, '$'));
      END;

      CREATE TRIGGER IF NOT EXISTS messages_au
      AFTER UPDATE ON messages BEGIN
        INSERT OR REPLACE INTO messages_fts (rowid, message_id, chat_id, content)
        VALUES (new.rowid, new.id, new.chat_id, json_extract(new.content, '$'));
      END;

      CREATE TRIGGER IF NOT EXISTS messages_ad
      AFTER DELETE ON messages BEGIN
        DELETE FROM messages_fts WHERE rowid = old.rowid;
      END;
    `,
  },
];

function runMigrations(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at INTEGER NOT NULL
    );
  `);

  const getApplied = db.prepare("SELECT id FROM schema_migrations");
  const applied = new Set(getApplied.all().map((row) => row.id));

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.id)) {
      continue;
    }

    try {
      db.exec("BEGIN;");
      db.exec(migration.sql);
      db.prepare(
        "INSERT INTO schema_migrations (id, name, applied_at) VALUES (?, ?, ?)"
      ).run(migration.id, migration.name, Date.now());
      db.exec("COMMIT;");
    } catch (error) {
      db.exec("ROLLBACK;");
      throw error;
    }
  }
}

module.exports = { runMigrations };
