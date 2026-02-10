const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { runMigrations } = require("./migrations");

let dbInstance = null;

function initializeDatabase(userDataPath) {
  if (dbInstance) {
    return dbInstance;
  }

  const dataDir = path.join(userDataPath, "data");
  fs.mkdirSync(dataDir, { recursive: true });

  const dbPath = path.join(dataDir, "notes.db");
  const db = new DatabaseSync(dbPath);

  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA synchronous = NORMAL;");

  runMigrations(db);

  dbInstance = db;
  return dbInstance;
}

function getDatabase() {
  if (!dbInstance) {
    throw new Error("Database not initialized.");
  }
  return dbInstance;
}

module.exports = {
  initializeDatabase,
  getDatabase,
};
