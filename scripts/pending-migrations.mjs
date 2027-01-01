/**
 * Picks the migrations a database has not had yet, in journal order. It goes by
 * hash, because two early entries in the journal carry out-of-order dates.
 *
 * @param {{ sql: string[], hash: string, folderMillis: number }[]} migrations
 * @param {string[]} appliedHashes
 */
export function pendingMigrations(migrations, appliedHashes) {
  const applied = new Set(appliedHashes);
  return migrations
    .filter((migration) => !applied.has(migration.hash))
    .map(({ sql, hash, folderMillis }) => ({ hash, folderMillis, statements: sql.filter((statement) => statement.trim()) }));
}
