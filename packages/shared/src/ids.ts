/**
 * Relay ID helpers stub (implemented with shard-tagged UUIDv7 in Phase 2).
 */
export function logicalShardHex(logicalShard: number): string {
  if (!Number.isInteger(logicalShard) || logicalShard < 0 || logicalShard > 4095) {
    throw new RangeError(`logicalShard must be an integer between 0 and 4095, got ${logicalShard}`);
  }
  return logicalShard.toString(16).padStart(3, '0');
}

export function logicalShardOf(relayId: string): number {
  if (relayId.length < 18) {
    throw new Error(`Invalid Relay ID: ${relayId}`);
  }
  return Number.parseInt(relayId.slice(15, 18), 16);
}
