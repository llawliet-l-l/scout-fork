export function splitIntoChunks<Item>(
  items: ReadonlyArray<Item>,
  size: number,
): Item[][] {
  const chunks: Item[][] = [];
  for (let start = 0; start < items.length; start += size) {
    chunks.push(items.slice(start, start + size));
  }

  return chunks;
}

export function getAllowedValueOrNull<Value extends string>(
  allowedValues: ReadonlyArray<Value>,
  value: string | null,
): Value | null {
  return allowedValues.find((allowedValue) => allowedValue === value) ?? null;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
