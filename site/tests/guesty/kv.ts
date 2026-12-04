// In-memory stand-in for a Cloudflare KV namespace (test utility).
export function memoryKV(seed: Record<string, string> = {}) {
  const store = new Map(Object.entries(seed));
  const puts: { key: string; value: string; opts?: unknown }[] = [];
  return {
    store,
    puts,
    async get(key: string) { return store.get(key) ?? null; },
    async put(key: string, value: string, opts?: unknown) { puts.push({ key, value, opts }); store.set(key, value); },
    async delete(key: string) { store.delete(key); },
  } as unknown as KVNamespace & { store: Map<string, string>; puts: { key: string; value: string; opts?: unknown }[] };
}
