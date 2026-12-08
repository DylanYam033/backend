import { NextResponse } from 'next/server';
import { openApiSpec } from '@/lib/openapi/spec';

// GET /api/openapi.json — contrato OpenAPI de la API
export function GET() {
  return NextResponse.json(openApiSpec);
}
