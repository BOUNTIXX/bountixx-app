import assert from "node:assert/strict";
import { test } from "node:test";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { pendingMigrations } from "./pending-migrations.mjs";

const all = readMigrationFiles({ migrationsFolder: "./drizzle" });

test("a new database gets every migration, in journal order", () => {
  const pending = pendingMigrations(all, []);
  assert.deepEqual(pending.map((m) => m.hash), all.map((m) => m.hash));
  assert.match(pending[0].statements.join("\n"), /CREATE TABLE "users"/);
});

test("an up-to-date database gets nothing", () => {
  assert.deepEqual(pendingMigrations(all, all.map((m) => m.hash)), []);
});

test("an early migration with an out-of-order date is still picked up", () => {
  const skipped = all[3];
  assert.deepEqual(pendingMigrations(all, all.filter((m) => m !== skipped).map((m) => m.hash)).map((m) => m.hash), [skipped.hash]);
});

test("no statement is empty", () => {
  assert.ok(pendingMigrations(all, []).every((m) => m.statements.length > 0 && m.statements.every((s) => s.trim())));
});
