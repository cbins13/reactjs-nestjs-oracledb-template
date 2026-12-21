import { backendFetch } from '@/lib/backend';

const cache = { 'Cache-Control': 'no-store' };
const reads: Readonly<Record<string, string>> = Object.freeze({
  getQueueStatus: 'getQueueStatus',
  getConsultationStats: 'getConsultationStats',
  getTodayTickets: 'getTodayTickets',
  heroPlaylist: 'content/hero-playlist',
  announcements: 'content/marquee-items/active',
  displayConfig: 'content/display-config',
  videoPlaylist: 'content/active-video-playlist',
});

async function forward(path: string, options?: RequestInit) {
  try {
    const response = await backendFetch(`/clinicQueue/${path}`, options);
    if (response.status < 500) {
      return Response.json(await response.json(), {
        status: response.status,
        headers: cache,
      });
    }
  } catch {
    // A failed response does not tell the browser whether a save committed.
  }
  return Response.json(
    { message: 'The clinic queue is temporarily unavailable.' },
    { status: 503, headers: cache },
  );
}

export async function GET(
  _request: Request,
  { params }: RouteContext<'/health-services-unit/api/[operation]'>,
) {
  const { operation } = await params;
  if (Object.hasOwn(reads, operation)) return forward(reads[operation]);
  return new Response(null, { status: 404 });
}

export async function POST(
  request: Request,
  { params }: RouteContext<'/health-services-unit/api/[operation]'>,
) {
  const { operation } = await params;
  if (operation !== 'reserveTicket' && operation !== 'saveTicket') {
    return new Response(null, { status: 404 });
  }
  return forward(operation, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: await request.text(),
  });
}
