import { getAuthContext } from '@/lib/auth/get-auth-context';
import { createSolicitudesRepository } from '@/lib/repositories/solicitudes.repository';
import { createSolicitudesService } from '@/lib/services/solicitudes.service';
import { crearSolicitudSchema } from '@/lib/validation/solicitudes.schema';
import { AppError } from '@/lib/http/errors';
import { ok, fail, readJson } from '@/lib/http/responses';
import { z } from 'zod';

// GET /api/solicitudes?estado=pendiente
export async function GET(req: Request) {
  try {
    const { supabase, perfil } = await getAuthContext(req);
    const estado = new URL(req.url).searchParams.get('estado');
    const service = createSolicitudesService(createSolicitudesRepository(supabase));
    return ok(await service.listar(perfil, estado));
  } catch (e) {
    return fail(e);
  }
}

// POST /api/solicitudes  { tipoServicio, descripcion }
export async function POST(req: Request) {
  try {
    const { supabase, perfil } = await getAuthContext(req);
    const parsed = crearSolicitudSchema.safeParse(await readJson(req));
    if (!parsed.success)
      throw new AppError('VALIDATION_ERROR', 'Datos inválidos', z.flattenError(parsed.error).fieldErrors);
    const service = createSolicitudesService(createSolicitudesRepository(supabase));
    return ok(await service.crear(perfil, parsed.data), 201);
  } catch (e) {
    return fail(e);
  }
}
