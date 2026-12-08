import { NextResponse, type NextRequest } from 'next/server';

// CORS para la web admin (React/Vite en otro origen). La app móvil nativa no lo necesita.
const allowedOrigins = (process.env.CORS_ORIGIN ?? '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, '')) // el header Origin nunca trae "/" final
  .filter(Boolean);

const corsOptions = {
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '600',
};

export function proxy(request: NextRequest) {
  const origin = request.headers.get('origin') ?? '';
  const allowOrigin: Record<string, string> = allowedOrigins.includes(origin)
    ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' }
    : {};

  if (request.method === 'OPTIONS') {
    return new NextResponse(null, { status: 204, headers: { ...allowOrigin, ...corsOptions } });
  }

  const response = NextResponse.next();
  for (const [k, v] of Object.entries({ ...allowOrigin, ...corsOptions })) response.headers.set(k, v);
  return response;
}

export const config = {
  matcher: '/api/:path*',
};
