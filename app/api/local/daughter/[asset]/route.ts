import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { localOwnerEnabled } from '../../../../../services/providers/self-hosted.mjs';
import lock from '../../../../../config/daughter-artifact-lock.json';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Only the four pinned runtime files are exposed on the private loopback app.
export async function GET(request: Request, { params }: { params: Promise<{ asset: string }> }) {
  const denied = () => new Response('Not found', { status: 404 });
  if (!localOwnerEnabled() || !process.env.OLD_MODELS_MEDIA_ROOT) return denied();
  const expected = new URL(process.env.OLD_MODELS_ORIGIN!);
  const host = request.headers.get('host');
  if (host !== expected.host || (request.headers.get('x-forwarded-host') && request.headers.get('x-forwarded-host') !== expected.host)
      || (request.headers.get('origin') && request.headers.get('origin') !== expected.origin)
      || ['cross-site','same-site'].includes(request.headers.get('sec-fetch-site') ?? '')) return denied();
  const { asset } = await params;
  const file = lock.files.find(f => path.basename(f.path) === asset);
  if (!file) return denied();
  try {
    const root = path.dirname(process.env.OLD_MODELS_MEDIA_ROOT);
    const bytes = await readFile(path.join(root, file.path));
    if (bytes.length !== file.bytes || createHash('sha256').update(bytes).digest('hex') !== file.sha256) {
      return new Response('Artifact failed checksum verification', { status: 409 });
    }
    const type = asset.endsWith('.js') ? 'text/javascript; charset=utf-8' : asset.endsWith('.json') ? 'application/json' :
      asset === 'LICENSE' ? 'text/plain; charset=utf-8' : 'application/octet-stream';
    return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin' } });
  } catch {
    return denied();
  }
}
