import { NextResponse } from 'next/server';
import { AppError } from './errors';

export const ok = <T>(data: T, status = 200) => NextResponse.json({ data }, { status });

export function fail(err: unknown) {
  if (err instanceof AppError) {
    return NextResponse.json(
      { error: { code: err.code, message: err.message, details: err.details } },
      { status: err.status },
    );
  }
  console.error('[API] Error inesperado:', err);
  return NextResponse.json(
    { error: { code: 'INTERNAL_ERROR', message: 'Error inesperado procesando la solicitud' } },
    { status: 500 },
  );
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new AppError('VALIDATION_ERROR', 'Body JSON inválido');
  }
}
