import { backendUrl } from '@/lib/backend';

const responseHeaders = [
  'accept-ranges',
  'cache-control',
  'content-range',
  'content-type',
  'etag',
  'last-modified',
];

export async function GET(
  request: Request,
  { params }: RouteContext<'/health-services-unit/media/[kind]/[id]'>,
) {
  const { kind, id } = await params;
  if (
    (kind !== 'hero-image' && kind !== 'video') ||
    !/^[1-9]\d{0,15}$/.test(id) ||
    !Number.isSafeInteger(Number(id))
  ) {
    return new Response(null, { status: 404 });
  }

  const headers = new Headers();
  for (const name of [
    'range',
    'if-range',
    'if-none-match',
    'if-modified-since',
  ]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const controller = new AbortController();
  // Limit connection setup without imposing the JSON API timeout on media playback.
  const deadline = setTimeout(() => controller.abort(), 10_000);
  try {
    const upstream = await fetch(
      backendUrl(`/clinicQueue/content/${kind}/${id}`),
      {
        headers,
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.any([request.signal, controller.signal]),
      },
    );
    const output = new Headers({ 'X-Content-Type-Options': 'nosniff' });
    for (const name of responseHeaders) {
      const value = upstream.headers.get(name);
      if (value) output.set(name, value);
    }
    const length = upstream.headers.get('content-length');
    if (upstream.ok && length && !upstream.headers.has('content-encoding'))
      output.set('content-length', length);
    if (!upstream.ok) void upstream.body?.cancel().catch(() => {});
    return new Response(upstream.ok ? upstream.body : null, {
      headers: output,
      status: upstream.status,
    });
  } catch {
    return new Response(null, { status: 503 });
  } finally {
    clearTimeout(deadline);
  }
}
