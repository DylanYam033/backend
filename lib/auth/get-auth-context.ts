import type { SupabaseClient } from '@supabase/supabase-js';
import { createUserClient } from '@/lib/supabase/client';
import { AppError } from '@/lib/http/errors';
import type { Perfil } from '@/types/solicitud';

export interface AuthContext {
  supabase: SupabaseClient;
  perfil: Perfil;
}

// Web admin y app móvil envían `Authorization: Bearer <access_token>`.
export async function getAuthContext(req: Request): Promise<AuthContext> {
  const token = req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw new AppError('UNAUTHENTICATED', 'Debe iniciar sesión');

  const supabase = createUserClient(token);

  // getUser valida el token contra Supabase Auth (no basta con decodificarlo)
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) throw new AppError('UNAUTHENTICATED', 'Sesión inválida o expirada');

  const { data: perfil } = await supabase
    .from('perfiles')
    .select('id, nombre, apartamento, rol')
    .eq('id', user.id)
    .maybeSingle();
  if (!perfil) throw new AppError('FORBIDDEN', 'El usuario no tiene un perfil asignado');

  return { supabase, perfil: perfil as Perfil };
}
