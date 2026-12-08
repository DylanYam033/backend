import type { SupabaseClient } from '@supabase/supabase-js';

export interface PushTokensRepository {
  registrar(token: string, plataforma: string | null): Promise<void>;
  eliminar(token: string): Promise<void>;
  tokensDe(userId: string): Promise<string[]>;
}

export function createPushTokensRepository(db: SupabaseClient): PushTokensRepository {
  return {
    async registrar(token, plataforma) {
      // RPC: reasigna el token si el dispositivo cambió de usuario
      const { error } = await db.rpc('registrar_push_token', { p_token: token, p_plataforma: plataforma });
      if (error) throw error;
    },

    async eliminar(token) {
      const { error } = await db.from('push_tokens').delete().eq('token', token);
      if (error) throw error;
    },

    async tokensDe(userId) {
      // Con el JWT del admin: la política push_tokens_select le permite leerlos
      const { data, error } = await db.from('push_tokens').select('token').eq('user_id', userId);
      if (error) throw error;
      return (data ?? []).map((r) => r.token);
    },
  };
}
