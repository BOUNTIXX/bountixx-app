import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { hasAffordableEntry, isUnlimitedCoinsEmail } from "./coins";

const original = process.env.ADMIN_EMAIL;
afterEach(() => {
  if (original === undefined) delete process.env.ADMIN_EMAIL;
  else process.env.ADMIN_EMAIL = original;
});

test("nobody has unlimited coins when ADMIN_EMAIL is unset or blank", () => {
  delete process.env.ADMIN_EMAIL;
  assert.equal(isUnlimitedCoinsEmail("player@example.com"), false);
  assert.equal(isUnlimitedCoinsEmail(null), false);
  process.env.ADMIN_EMAIL = "  ";
  assert.equal(isUnlimitedCoinsEmail(""), false);
  assert.equal(isUnlimitedCoinsEmail(undefined), false);
  assert.equal(hasAffordableEntry(0, null), false);
});

test("only the account in ADMIN_EMAIL is unlimited", () => {
  process.env.ADMIN_EMAIL = "Owner@Example.com";
  assert.equal(isUnlimitedCoinsEmail(" owner@example.com "), true);
  assert.equal(isUnlimitedCoinsEmail("player@example.com"), false);
});
