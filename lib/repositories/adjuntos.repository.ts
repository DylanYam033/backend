import type { SupabaseClient } from '@supabase/supabase-js';
import { AppError } from '@/lib/http/errors';
import type { Adjunto } from '@/types/solicitud';

export const BUCKET_EVIDENCIAS = 'evidencias';
const SIGNED_URL_TTL = 60 * 60; // 1 hora

interface AdjuntoRow {
  id: string;
  path: string;
  mime_type: string;
  created_at: string;
}

export interface AdjuntosRepository {
  listar(solicitudId: string): Promise<Adjunto[]>;
  contar(solicitudId: string): Promise<number>;
  subir(input: { solicitudId: string; path: string; data: Blob; mimeType: string; size: number }): Promise<Adjunto>;
}

export function createAdjuntosRepository(db: SupabaseClient): AdjuntosRepository {
  const storage = () => db.storage.from(BUCKET_EVIDENCIAS);

  async function firmar(rows: AdjuntoRow[]): Promise<Adjunto[]> {
    if (rows.length === 0) return [];
    const { data, error } = await storage().createSignedUrls(rows.map((r) => r.path), SIGNED_URL_TTL);
    if (error) throw error;
    return rows.map((r, i) => ({
      id: r.id,
      url: data[i]?.signedUrl ?? '',
      mimeType: r.mime_type,
      createdAt: r.created_at,
    }));
  }

  return {
    async listar(solicitudId) {
      const { data, error } = await db
        .from('solicitud_adjuntos')
        .select('id, path, mime_type, created_at')
        .eq('solicitud_id', solicitudId)
        .order('created_at');
      if (error) throw error;
      return firmar(data ?? []);
    },

    async contar(solicitudId) {
      const { count, error } = await db
        .from('solicitud_adjuntos')
        .select('id', { count: 'exact', head: true })
        .eq('solicitud_id', solicitudId);
      if (error) throw error;
      return count ?? 0;
    },

    async subir({ solicitudId, path, data, mimeType, size }) {
      const up = await storage().upload(path, data, { contentType: mimeType, upsert: false });
      if (up.error) {
        // Rechazos del bucket (tipo o tamaño) son errores del archivo, no del servidor
        if (/mime|type|size|large/i.test(up.error.message))
          throw new AppError('INVALID_FILE', 'La imagen no pudo guardarse: formato o tamaño no permitido', {
            detalle: up.error.message,
          });
        throw up.error;
      }

      const { data: row, error } = await db
        .from('solicitud_adjuntos')
        .insert({ solicitud_id: solicitudId, path, mime_type: mimeType, size_bytes: size })
        .select('id, path, mime_type, created_at')
        .single();
      if (error) {
        if (error.code === 'P0002') throw new AppError('INVALID_FILE', error.message);
        throw error;
      }
      const [adjunto] = await firmar([row]);
      return adjunto;
    },
  };
}
