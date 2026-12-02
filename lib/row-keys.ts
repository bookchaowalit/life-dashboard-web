/** Keep duplicate rows renderable while preserving keys when distinct rows are reordered. */
export function rowsWithKeys<T>(rows: readonly T[], identify: (row: T) => readonly unknown[]) {
  const occurrences = new Map<string, number>();
  return rows.map(row => {
    const identity = JSON.stringify(identify(row));
    const occurrence = occurrences.get(identity) ?? 0;
    occurrences.set(identity, occurrence + 1);
    return { row, key: `${identity}:${occurrence}` };
  });
}
