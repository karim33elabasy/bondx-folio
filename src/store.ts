// Media storage behind one interface: R2 when the MEDIA binding exists, otherwise KV (values up to 25MiB).
import type { Env } from './env';

export interface StoredObject {
  body: ReadableStream | ArrayBuffer;
  type: string;
  size: number;
}

export interface Store {
  kind: 'r2' | 'kv';
  put(key: string, data: ArrayBuffer, type: string): Promise<void>;
  get(key: string): Promise<StoredObject | null>;
  delete(keys: string[]): Promise<void>;
}

class R2Store implements Store {
  kind = 'r2' as const;
  constructor(private b: R2Bucket) {}
  async put(key: string, data: ArrayBuffer, type: string) {
    await this.b.put(key, data, { httpMetadata: { contentType: type } });
  }
  async get(key: string) {
    const o = await this.b.get(key);
    if (!o) return null;
    return { body: o.body, type: o.httpMetadata?.contentType || 'application/octet-stream', size: o.size };
  }
  async delete(keys: string[]) {
    for (let i = 0; i < keys.length; i += 1000) await this.b.delete(keys.slice(i, i + 1000));
  }
}

class KVStore implements Store {
  kind = 'kv' as const;
  constructor(private kv: KVNamespace) {}
  async put(key: string, data: ArrayBuffer, type: string) {
    await this.kv.put(key, data, { metadata: { type, size: data.byteLength } });
  }
  async get(key: string) {
    const r = await this.kv.getWithMetadata<{ type: string; size: number }>(key, 'arrayBuffer');
    if (!r.value) return null;
    return { body: r.value, type: r.metadata?.type || 'application/octet-stream', size: r.value.byteLength };
  }
  async delete(keys: string[]) {
    await Promise.all(keys.map(k => this.kv.delete(k)));
  }
}

export function store(env: Env): Store {
  if (env.MEDIA) return new R2Store(env.MEDIA);
  if (env.MEDIA_KV) return new KVStore(env.MEDIA_KV);
  throw new Error('No media binding: add MEDIA (R2) or MEDIA_KV (KV) in wrangler.jsonc');
}

/** GET /m/<key>: media is immutable (keys are random), so it caches for a year. */
export async function serveMedia(env: Env, key: string, req: Request): Promise<Response> {
  if (!/^[A-Za-z0-9_\-/.]{8,200}$/.test(key) || key.includes('..')) return new Response('Not found', { status: 404 });
  const cache = caches.default;
  const cacheKey = new Request(new URL(req.url).origin + '/m/' + key);
  const hit = await cache.match(cacheKey);
  if (hit) return hit;
  const o = await store(env).get(key);
  if (!o) return new Response('Not found', { status: 404 });
  const res = new Response(o.body, {
    headers: {
      'content-type': o.type,
      'content-length': String(o.size),
      'cache-control': 'public, max-age=31536000, immutable',
      'access-control-allow-origin': '*',
      'x-content-type-options': 'nosniff',
    },
  });
  // Videos are sent with range support by the browser cache; small enough to cache whole.
  if (o.size <= 25 * 1024 * 1024) await cache.put(cacheKey, res.clone());
  return res;
}
