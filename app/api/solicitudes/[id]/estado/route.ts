import { getAuthContext } from '@/lib/auth/get-auth-context';
import { createSolicitudesRepository } from '@/lib/repositories/solicitudes.repository';
import { createSolicitudesService } from '@/lib/services/solicitudes.service';
import { actualizarEstadoSchema, idSchema } from '@/lib/validation/solicitudes.schema';
import { AppError } from '@/lib/http/errors';
import { ok, fail, readJson } from '@/lib/http/responses';

// PATCH /api/solicitudes/:id/estado  { estado }
export async function PATCH(req: Request, ctx: RouteContext<'/api/solicitudes/[id]/estado'>) {
  try {
    const { supabase, perfil } = await getAuthContext(req);
    const { id } = await ctx.params;
    if (!idSchema.safeParse(id).success) throw new AppError('VALIDATION_ERROR', 'ID de solicitud inválido');
    const parsed = actualizarEstadoSchema.safeParse(await readJson(req));
    if (!parsed.success) throw new AppError('VALIDATION_ERROR', 'El campo estado es obligatorio');
    const service = createSolicitudesService(createSolicitudesRepository(supabase));
    return ok(await service.actualizarEstado(perfil, id, parsed.data.estado));
  } catch (e) {
    return fail(e);
  }
}
