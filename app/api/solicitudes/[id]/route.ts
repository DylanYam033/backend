import { getAuthContext } from '@/lib/auth/get-auth-context';
import { createSolicitudesRepository } from '@/lib/repositories/solicitudes.repository';
import { createAdjuntosRepository } from '@/lib/repositories/adjuntos.repository';
import { createSolicitudesService } from '@/lib/services/solicitudes.service';
import { idSchema } from '@/lib/validation/solicitudes.schema';
import { AppError } from '@/lib/http/errors';
import { ok, fail } from '@/lib/http/responses';
import type { SolicitudDetalle } from '@/types/solicitud';

// GET /api/solicitudes/:id — detalle con fotos (URLs firmadas)
export async function GET(req: Request, ctx: RouteContext<'/api/solicitudes/[id]'>) {
  try {
    const { supabase, perfil } = await getAuthContext(req);
    const { id } = await ctx.params;
    if (!idSchema.safeParse(id).success) throw new AppError('VALIDATION_ERROR', 'ID de solicitud inválido');
    const service = createSolicitudesService(createSolicitudesRepository(supabase));
    const solicitud = await service.obtener(perfil, id); // valida existencia y propiedad
    const adjuntos = await createAdjuntosRepository(supabase).listar(id);
    return ok<SolicitudDetalle>({ ...solicitud, adjuntos });
  } catch (e) {
    return fail(e);
  }
}
