const UNITS: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };

/** Converts "15m", "12h", "7d" to milliseconds. */
export function ttlToMs(ttl: string): number {
  const match = /^(\d+)([smhd])$/.exec(ttl.trim());
  if (!match) throw new Error(`Invalid TTL "${ttl}". Use formats like 15m, 12h or 7d`);
  return Number(match[1]) * UNITS[match[2]];
}
