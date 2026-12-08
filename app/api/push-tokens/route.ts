import { z } from 'zod';
import { getAuthContext } from '@/lib/auth/get-auth-context';
import { createPushTokensRepository } from '@/lib/repositories/push-tokens.repository';
import { createNotificacionesService } from '@/lib/services/notificaciones.service';
import { AppError } from '@/lib/http/errors';
import { ok, fail, readJson } from '@/lib/http/responses';

const registrarSchema = z.object({
  token: z.string({ error: 'token es obligatorio' }),
  plataforma: z.enum(['ios', 'android']).nullish(),
});
const eliminarSchema = z.object({ token: z.string({ error: 'token es obligatorio' }) });

// POST /api/push-tokens  { token, plataforma } — registra el dispositivo del usuario autenticado
export async function POST(req: Request) {
  try {
    const { supabase } = await getAuthContext(req);
    const parsed = registrarSchema.safeParse(await readJson(req));
    if (!parsed.success) throw new AppError('VALIDATION_ERROR', 'Datos inválidos', z.flattenError(parsed.error).fieldErrors);
    const service = createNotificacionesService(createPushTokensRepository(supabase));
    await service.registrarToken(parsed.data.token, parsed.data.plataforma ?? null);
    return ok({ registrado: true }, 201);
  } catch (e) {
    return fail(e);
  }
}

// DELETE /api/push-tokens  { token } — al cerrar sesión deja de recibir notificaciones
export async function DELETE(req: Request) {
  try {
    const { supabase } = await getAuthContext(req);
    const parsed = eliminarSchema.safeParse(await readJson(req));
    if (!parsed.success) throw new AppError('VALIDATION_ERROR', 'El campo token es obligatorio');
    await createNotificacionesService(createPushTokensRepository(supabase)).eliminarToken(parsed.data.token);
    return ok({ eliminado: true });
  } catch (e) {
    return fail(e);
  }
}
