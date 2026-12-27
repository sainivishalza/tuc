/** Reads a request or response body, stopping at a set size instead of after it has all arrived. */
export async function readText(source: Request | Response, maxBytes: number): Promise<string | null> {
  if (Number(source.headers.get("content-length") ?? 0) > maxBytes) return null;
  if (!source.body) return "";
  const reader = source.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(parts).toString("utf8");
    size += value.length;
    if (size > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    parts.push(value);
  }
}

export async function readJson(request: Request, maxBytes = 20_000): Promise<Record<string, unknown> | null> {
  const text = await readText(request, maxBytes);
  if (text === null) return null;
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
