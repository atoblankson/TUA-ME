// Run: node --test src/client/config.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { displayRecipient, isSavedLabel, shortAddr } from "./config.ts";

test("displayRecipient drops the saved-contact suffix and shortens addresses", () => {
  assert.equal(displayRecipient("Kwame (Saved Contact)"), "Kwame");
  assert.equal(displayRecipient("6Fu1yR6g2mAo5PiKxN77hvWmMYkBR3Y4oEz2Y3YBnhZ5"), "6Fu1…nhZ5");
  assert.equal(displayRecipient("Ama Mensah"), "Ama Mensah");
  assert.equal(isSavedLabel("Kwame (Saved Contact)"), true);
  assert.equal(shortAddr("short"), "short");
});
