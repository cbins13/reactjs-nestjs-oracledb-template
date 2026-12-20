import { Body, Controller, HttpCode, type INestApplication, Post, UseGuards } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import type { AddressInfo } from 'node:net';
import { AuthThrottlerGuard } from './auth-throttler.guard';

const LIMIT = 5;

// Mirrors how the real routes use the guard: one public route keyed by the username in the
// body, one authenticated route keyed by the signed-in user.
@Controller('t')
class TestController {
  @Post('login')
  @HttpCode(200)
  @UseGuards(AuthThrottlerGuard)
  login(@Body() _body: unknown) {
    return { ok: true };
  }

  @Post('password')
  @HttpCode(200)
  @UseGuards(AuthThrottlerGuard)
  password(@Body() _body: unknown) {
    return { ok: true };
  }
}

describe('AuthThrottlerGuard', () => {
  let app: INestApplication;
  let baseUrl: string;

  beforeEach(async () => {
    // A fresh app per test gives each test its own counters.
    const moduleRef = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ limit: LIMIT, ttl: 60_000 }])],
      controllers: [TestController],
      providers: [AuthThrottlerGuard],
    }).compile();
    app = moduleRef.createNestApplication();
    // Stand-in for JwtAuthGuard: the real one sets request.user before route guards run.
    app.use((req: any, _res: unknown, next: () => void) => {
      const id = req.headers['x-user-id'];
      if (id) req.user = { userId: Number(id) };
      next();
    });
    await app.listen(0);
    baseUrl = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
  });

  afterEach(() => app.close());

  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    fetch(`${baseUrl}/t/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });

  const attempts = async (n: number, send: () => Promise<Response>) => {
    const statuses: number[] = [];
    for (let i = 0; i < n; i++) statuses.push((await send()).status);
    return statuses;
  };

  it('allows the limit, then answers 429 with Retry-After', async () => {
    const statuses = await attempts(LIMIT + 2, () => post('login', { username: 'ada' }));
    expect(statuses).toEqual([...Array(LIMIT).fill(200), 429, 429]);

    const blocked = await post('login', { username: 'ada' });
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  it('does not block other usernames that arrive from the same address', async () => {
    await attempts(LIMIT + 1, () => post('login', { username: 'ada' }));
    expect((await post('login', { username: 'ada' })).status).toBe(429);
    // Every browser reaches the API through the Next.js server, i.e. from one IP.
    expect((await post('login', { username: 'grace' })).status).toBe(200);
  });

  it('counts case and surrounding whitespace variants of a username together', async () => {
    const variants = ['ada', 'ADA', ' Ada ', 'aDa', 'ada'];
    await attempts(variants.length, () => post('login', { username: variants.shift() }));
    expect((await post('login', { username: ' ADA' })).status).toBe(429);
  });

  it('keys authenticated routes on the user, ignoring the request body', async () => {
    const statuses = await attempts(LIMIT + 1, () => post('password', { username: 'whoever' }, { 'x-user-id': '1' }));
    expect(statuses.at(-1)).toBe(429);
    expect((await post('password', { username: 'whoever' }, { 'x-user-id': '2' })).status).toBe(200);
  });

  it('keeps login and password-change counters separate for the same user', async () => {
    await attempts(LIMIT + 1, () => post('password', {}, { 'x-user-id': '1' }));
    expect((await post('login', { username: 'ada' }, { 'x-user-id': '1' })).status).toBe(200);
  });

  it('falls back to the address when the body has no usable username, without erroring', async () => {
    for (const body of [{}, { username: 42 }, { username: '   ' }, { username: null }]) {
      expect((await post('login', body)).status).toBe(200);
    }
    // The four requests above shared one address bucket, so one more fits and the next does not.
    expect((await post('login', {})).status).toBe(200);
    expect((await post('login', {})).status).toBe(429);
  });
});
