const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");
const { initializeDatabase } = require("../src/main/db/database");
const repository = require("../src/main/db/repository");

const testRoot = fs.mkdtempSync(path.join(os.tmpdir(), "windows-note-app-test-"));
initializeDatabase(testRoot);

test("repository chat/message/search flow works", () => {
  const createdAt = Date.now();
  const chat = repository.createChat({
    title: `QA Chat ${createdAt}`,
    isLocked: false,
    createdAt,
  });

  assert.ok(chat.id);
  assert.equal(chat.title, `QA Chat ${createdAt}`);

  const sent = repository.sendMessage({
    chatId: chat.id,
    message: {
      type: "text",
      content: "alpha beta note",
      createdAt: createdAt + 1,
    },
  });

  assert.equal(sent.chatId, chat.id);
  assert.equal(sent.type, "text");

  const messages = repository.getMessages(chat.id);
  assert.equal(messages.length, 1);
  assert.equal(messages[0].content, "alpha beta note");

  const searchResults = repository.searchMessages({ query: "alpha", from: null, to: null });
  assert.ok(searchResults.some((message) => message.id === sent.id));
});

test("repository reminder lifecycle works", () => {
  const now = Date.now();
  const chat = repository.createChat({
    title: `Reminder Chat ${now}`,
    isLocked: false,
    createdAt: now,
  });

  const msg = repository.sendMessage({
    chatId: chat.id,
    message: {
      type: "text",
      content: "remind me",
      createdAt: now + 1,
    },
  });

  const reminder = repository.createReminder({
    messageId: msg.id,
    triggerAt: now - 10,
  });

  const due = repository.getDueReminders(now);
  assert.ok(due.some((entry) => entry.id === reminder.id));

  repository.markReminderTriggered(reminder.id);
  const dueAfterMark = repository.getDueReminders(now);
  assert.equal(dueAfterMark.some((entry) => entry.id === reminder.id), false);
});

test("repository settings and chat mutation flow works", () => {
  const now = Date.now();
  const chat = repository.createChat({
    title: `Rename Chat ${now}`,
    isLocked: false,
    createdAt: now,
  });

  const renamed = repository.renameChat(chat.id, "Renamed Chat");
  assert.equal(renamed.title, "Renamed Chat");

  const settings = repository.updateSettings({
    theme: "dark",
    accentColor: "#123ABC",
    animationLevel: "low",
  });
  assert.equal(settings.theme, "dark");
  assert.equal(settings.accentColor, "#123ABC");
  assert.equal(settings.animationLevel, "low");

  repository.deleteChat(chat.id);
  assert.throws(() => repository.deleteChat(chat.id), /Chat not found/);
});
