type Entry = { createdAt: Date; amountSantim: number; lateFeeSantim: number };

export function monthlyTotals(entries: Entry[]) {
  const empty = () => ({ count: 0, base: 0, fees: 0, total: 0 });
  const months = new Map<string, ReturnType<typeof empty>>();
  const overall = empty();
  for (const entry of entries) {
    // Addis Ababa is UTC+3 throughout the year.
    const month = new Date(entry.createdAt.getTime() + 10800000).toISOString().slice(0,7);
    const row = months.get(month) ?? empty();
    for (const bucket of [row, overall]) {
      bucket.count++;
      bucket.base += entry.amountSantim;
      bucket.fees += entry.lateFeeSantim;
      bucket.total = bucket.base + bucket.fees;
    }
    months.set(month, row);
  }
  return { overall, months: [...months].sort(([a],[b]) => b.localeCompare(a)) };
}