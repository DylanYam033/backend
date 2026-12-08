import { getAuthContext } from '@/lib/auth/get-auth-context';
import { createSolicitudesRepository } from '@/lib/repositories/solicitudes.repository';
import { createSolicitudesService } from '@/lib/services/solicitudes.service';
import { idSchema } from '@/lib/validation/solicitudes.schema';
import { AppError } from '@/lib/http/errors';
import { ok, fail } from '@/lib/http/responses';

// GET /api/solicitudes/:id
export async function GET(req: Request, ctx: RouteContext<'/api/solicitudes/[id]'>) {
  try {
    const { supabase, perfil } = await getAuthContext(req);
    const { id } = await ctx.params;
    if (!idSchema.safeParse(id).success) throw new AppError('VALIDATION_ERROR', 'ID de solicitud inválido');
    const service = createSolicitudesService(createSolicitudesRepository(supabase));
    return ok(await service.obtener(perfil, id));
  } catch (e) {
    return fail(e);
  }
}
