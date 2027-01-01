#!/usr/bin/env node
/**
 * Brings the database up to date as part of a deploy, so nobody has to copy
 * the connection string onto their own machine. Vercel runs it before the
 * build. Every pending migration goes in as one transaction: it all applies or
 * nothing does.
 */
import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { pendingMigrations } from "./pending-migrations.mjs";

config({ path: [".env.local", ".env"], quiet: true });

const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.log("[deploy-db] DATABASE_URL is not set, so there is no database to prepare.");
  process.exit(0);
}
if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {
  console.log("[deploy-db] Preview build: the database is left alone.");
  process.exit(0);
}

const sql = neon(url);
await sql`CREATE SCHEMA IF NOT EXISTS drizzle`;
await sql`CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at bigint)`;
const applied = await sql`SELECT hash FROM drizzle.__drizzle_migrations`;
const [{ existing }] = await sql`SELECT to_regclass('public.users') IS NOT NULL AS existing`;

if (existing && applied.length === 0) {
  console.log("[deploy-db] This database was set up by hand, so its tables are left as they are. Run `npm run db:patch` to update it.");
  process.exit(0);
}

const pending = pendingMigrations(readMigrationFiles({ migrationsFolder: "./drizzle" }), applied.map((row) => row.hash));
if (pending.length === 0) {
  console.log("[deploy-db] The database is already up to date.");
  process.exit(0);
}

await sql.transaction(pending.flatMap((migration) => [
  ...migration.statements.map((statement) => sql.query(statement)),
  sql`INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES (${migration.hash}, ${migration.folderMillis})`,
]));
console.log(`[deploy-db] Applied ${pending.length} migration(s).`);
