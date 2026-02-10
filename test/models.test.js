const test = require("node:test");
const assert = require("node:assert/strict");
const {
  validateChatInput,
  validateMessageInput,
  validateReminderInput,
  validateSearchInput,
  validateSettingsInput,
} = require("../src/shared/models");

test("validateChatInput provides defaults", () => {
  const input = validateChatInput({});
  assert.equal(input.title, "New Chat");
  assert.equal(input.isLocked, false);
  assert.equal(typeof input.createdAt, "number");
});

test("validateMessageInput accepts valid payload", () => {
  const payload = validateMessageInput({
    chatId: "chat-1",
    message: {
      type: "text",
      content: "hello",
      createdAt: Date.now(),
    },
  });
  assert.equal(payload.chatId, "chat-1");
  assert.equal(payload.message.type, "text");
  assert.equal(payload.message.content, "hello");
});

test("validateMessageInput rejects invalid type", () => {
  assert.throws(() => {
    validateMessageInput({
      chatId: "chat-1",
      message: { type: "bad-type", content: "x" },
    });
  }, /message.type must be one of/);
});

test("validateReminderInput requires message id", () => {
  assert.throws(() => {
    validateReminderInput({ messageId: "", time: Date.now() });
  }, /messageId is required/);
});

test("validateSearchInput enforces either query or date range", () => {
  assert.throws(() => {
    validateSearchInput({ query: "   " });
  }, /Provide a query or dateRange/);
});

test("validateSettingsInput accepts valid settings", () => {
  assert.doesNotThrow(() => {
    validateSettingsInput({
      theme: "dark",
      accentColor: "#3366AA",
      animationLevel: "medium",
    });
  });
});

test("validateSettingsInput rejects invalid accent color", () => {
  assert.throws(() => {
    validateSettingsInput({
      theme: "dark",
      accentColor: "blue",
      animationLevel: "medium",
    });
  }, /accentColor must be a #RRGGBB value/);
});
