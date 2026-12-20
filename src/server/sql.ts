import "server-only";

/**
 * Build a `%term%` pattern for ILIKE/LIKE with the wildcard characters in the
 * user's input escaped, so a search for "50%" does not match everything.
 * Use together with `ESCAPE '\'` in the SQL.
 */
export function containsPattern(term: string): string {
  return `%${term.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

/** node-postgres returns NUMERIC columns as strings to avoid precision loss. */
export function toNumber(value: string | number): number {
  return typeof value === "number" ? value : Number(value);
}
