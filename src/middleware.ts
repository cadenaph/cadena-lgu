import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// ── Route Allow-Lists ─────────────────────────────────────────────────────────
const PUBLIC_API_ROUTES = [
  '/api/auth/login',
  '/api/auth/register',
  // Public transparency portal — data intentionally open to the public
  '/api/procurements',
  '/api/vendors',
  '/api/departments',
  '/api/purchase-requests',
  '/api/budgets',
  '/api/executives',
  '/api/funds',
  '/api/lgus',
  '/api/ledger',
  '/api/bids/results',
];

// These require auth but are accessible to VENDOR role
const VENDOR_API_ROUTES = [
  '/api/vendors/',
  '/api/vendors',
  '/api/funds/request',
  '/api/auth/reset-password',
  '/api/auth/logout',
  '/api/secure-uploads/',
  '/api/bids',          // Vendors submitting bids on public procurements
  '/api/upload',        // Document upload during bid submission
];

const PUBLIC_PAGE_ROUTES = ['/login', '/register', '/public', '/'];

// ── In-Memory Rate Limiter ────────────────────────────────────────────────────
// Max N requests per window per IP. Resets after windowMs.
// (For multi-instance deployments swap this for Redis/Upstash)
const RATE_LIMITED_ROUTES = ['/api/auth/login', '/api/auth/register'];
const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitStore.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true; // allowed
  }
  entry.count++;
  if (entry.count > RATE_LIMIT_MAX) return false; // blocked
  return true;
}

// ── Session Parsing ───────────────────────────────────────────────────────────
function parseSession(cookie: string | undefined): { id: string; role: string; vendor_id?: string } | null {
  if (!cookie) return null;
  try {
    return JSON.parse(Buffer.from(cookie, 'base64').toString('utf8'));
  } catch {
    return null;
  }
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip static assets
  if (
    pathname.startsWith('/_next') ||
    pathname.match(/\.(ico|png|jpg|jpeg|svg|css|js|woff2?|map)$/)
  ) {
    return NextResponse.next();
  }

  const sessionUser = parseSession(request.cookies.get('egovchain_session')?.value);
  const clientIp = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || request.headers.get('x-real-ip')
    || 'unknown';

  // ── Rate Limiting ─────────────────────────────────────────────────────────
  if (RATE_LIMITED_ROUTES.some(r => pathname === r || pathname.startsWith(r))) {
    if (!checkRateLimit(clientIp)) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait 15 minutes and try again.' },
        { status: 429 }
      );
    }
  }

  // ── API Routes ────────────────────────────────────────────────────────────
  if (pathname.startsWith('/api/')) {
    // Public — no auth
    if (PUBLIC_API_ROUTES.some(r => pathname === r || pathname.startsWith(r))) {
      return NextResponse.next();
    }

    if (!sessionUser) {
      return NextResponse.json({ error: 'Unauthorized. Please log in.' }, { status: 401 });
    }

    // Vendor-role: restricted API surface
    if (sessionUser.role === 'VENDOR') {
      const allowed = VENDOR_API_ROUTES.some(r => pathname === r || pathname.startsWith(r));
      if (!allowed) {
        return NextResponse.json({ error: 'Forbidden. Insufficient permissions.' }, { status: 403 });
      }
    }

    // Forward vendor_id in a request header so route handlers can do IDOR checks
    const res = NextResponse.next();
    if (sessionUser.vendor_id) {
      const requestWithHeader = new Request(request.url, {
        headers: new Headers({
          ...Object.fromEntries(request.headers.entries()),
          'x-session-vendor-id': sessionUser.vendor_id,
          'x-session-user-id': sessionUser.id,
          'x-session-role': sessionUser.role,
        }),
        method: request.method,
        body: request.body,
      });
      return NextResponse.rewrite(request.url, { request: requestWithHeader });
    }
    return res;
  }

  // ── Page Routes ───────────────────────────────────────────────────────────
  if (PUBLIC_PAGE_ROUTES.some(r => pathname === r || pathname.startsWith(r))) {
    return NextResponse.next();
  }

  if (!sessionUser) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    return NextResponse.redirect(loginUrl);
  }

  const VENDOR_PAGE_PREFIXES = ['/vendor-portal', '/public', '/settings'];
  if (
    sessionUser.role === 'VENDOR' &&
    !VENDOR_PAGE_PREFIXES.some(p => pathname === p || pathname.startsWith(p))
  ) {
    const portalUrl = request.nextUrl.clone();
    portalUrl.pathname = '/vendor-portal';
    return NextResponse.redirect(portalUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
