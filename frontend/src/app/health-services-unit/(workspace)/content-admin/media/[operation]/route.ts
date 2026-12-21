import { cookies } from 'next/headers';
import { ACCESS_COOKIE } from '@/lib/auth-constants';
import { backendFetch } from '@/lib/backend';
import { can } from '@/lib/permissions';
import { getSession } from '@/lib/session';

export async function GET(
  _request: Request,
  { params }: RouteContext<'/health-services-unit/content-admin/media/[operation]'>,
) {
  const { operation } = await params;
  if (
    !/^[1-9]\d{0,15}$/.test(operation) ||
    !Number.isSafeInteger(Number(operation))
  )
    return new Response(null, { status: 404 });
  const access = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!access) return new Response(null, { status: 401 });
  try {
    const result = await backendFetch(
      `/clinicQueue/content/images/${operation}/preview`,
      { headers: { Authorization: `Bearer ${access}` } },
    );
    if (!result.ok) return new Response(null, { status: result.status });
    return new Response(result.body, {
      headers: {
        'Content-Type':
          result.headers.get('Content-Type') ?? 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}

export async function POST(
  request: Request,
  { params }: RouteContext<'/health-services-unit/content-admin/media/[operation]'>,
) {
  const { operation } = await params;
  if (operation !== 'upload') return new Response(null, { status: 404 });
  const originHeader = request.headers.get('origin');
  const origin = originHeader && URL.canParse(originHeader) ? new URL(originHeader) : null;
  const target = new URL(request.url);
  const host = request.headers.get('host') ?? target.host;
  if (!origin || origin.host !== host.toLowerCase() || origin.protocol !== target.protocol)
    return new Response(null, { status: 403 });
  const session = await getSession();
  if (!session || !can(session, 'hsu.content.manage'))
    return new Response(null, { status: session ? 403 : 401 });
  const access = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!access) return new Response(null, { status: 401 });
  const type = request.headers.get('content-type');
  if (!type?.startsWith('multipart/form-data;') || !request.body)
    return new Response(null, { status: 400 });
  try {
    const options: RequestInit & { duplex: 'half' } = {
      method: 'POST',
      body: request.body,
      duplex: 'half',
      headers: { Authorization: `Bearer ${access}`, 'Content-Type': type },
    };
    const result = await backendFetch('/clinicQueue/content/images', options);
    return Response.json(await result.json(), {
      status: result.status,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
