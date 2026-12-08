import { getAuthContext } from '@/lib/auth/get-auth-context';
import { createSolicitudesRepository } from '@/lib/repositories/solicitudes.repository';
import { createSolicitudesService } from '@/lib/services/solicitudes.service';
import { ok, fail } from '@/lib/http/responses';

// GET /api/solicitudes/resumen — conteo por estado (admin: todas, residente: propias)
export async function GET(req: Request) {
  try {
    const { supabase, perfil } = await getAuthContext(req);
    const service = createSolicitudesService(createSolicitudesRepository(supabase));
    return ok(await service.resumen(perfil));
  } catch (e) {
    return fail(e);
  }
}
