import { AppError } from '@/lib/http/errors';
import type { AdjuntosRepository } from '@/lib/repositories/adjuntos.repository';
import type { SolicitudesRepository } from '@/lib/repositories/solicitudes.repository';
import type { Perfil } from '@/types/solicitud';

export const MAX_ADJUNTOS = 5;
export const MAX_BYTES = 5 * 1024 * 1024;

const EXTENSION: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
};

export interface ArchivoEntrante {
  type: string;
  size: number;
  data: Blob;
}

export function createAdjuntosService(
  solicitudes: SolicitudesRepository,
  adjuntos: AdjuntosRepository,
  newId: () => string = () => crypto.randomUUID(),
) {
  return {
    async subir(perfil: Perfil, solicitudId: string, archivos: ArchivoEntrante[]) {
      if (perfil.rol !== 'residente')
        throw new AppError('FORBIDDEN', 'Solo el residente que creó la solicitud puede adjuntar fotos');
      if (archivos.length === 0) throw new AppError('VALIDATION_ERROR', 'Adjunta al menos una imagen');

      for (const a of archivos) {
        if (!EXTENSION[a.type])
          throw new AppError('INVALID_FILE', 'Formato no permitido. Usa JPG, PNG, WEBP o HEIC', { tipo: a.type });
        if (a.size <= 0 || a.size > MAX_BYTES)
          throw new AppError('INVALID_FILE', 'Cada imagen debe pesar máximo 5 MB');
      }

      const s = await solicitudes.obtener(solicitudId);
      if (!s || s.residenteId !== perfil.id) throw new AppError('NOT_FOUND', 'La solicitud no existe');

      const existentes = await adjuntos.contar(solicitudId);
      if (existentes + archivos.length > MAX_ADJUNTOS)
        throw new AppError('INVALID_FILE', `Una solicitud admite máximo ${MAX_ADJUNTOS} fotos`, {
          disponibles: MAX_ADJUNTOS - existentes,
        });

      const subidos = [];
      for (const a of archivos) {
        // La carpeta raíz es el id del residente: así lo exige la política de Storage
        const path = `${perfil.id}/${solicitudId}/${newId()}.${EXTENSION[a.type]}`;
        subidos.push(await adjuntos.subir({ solicitudId, path, data: a.data, mimeType: a.type, size: a.size }));
      }
      return subidos;
    },
  };
}
