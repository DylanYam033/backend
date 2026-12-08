import { AppError } from '@/lib/http/errors';
import { mensajeCambioEstado } from '@/lib/domain/notificaciones';
import { enviarExpoPush, type PushSender } from '@/lib/notifications/expo-push';
import type { PushTokensRepository } from '@/lib/repositories/push-tokens.repository';
import type { Solicitud } from '@/types/solicitud';

export const ANDROID_CHANNEL_ID = 'solicitudes';
const EXPO_TOKEN = /^Expo(nent)?PushToken\[[^\]]+\]$/;

export function createNotificacionesService(repo: PushTokensRepository, send: PushSender = enviarExpoPush) {
  return {
    async registrarToken(token: string, plataforma: string | null) {
      if (!EXPO_TOKEN.test(token)) throw new AppError('VALIDATION_ERROR', 'Token de notificaciones inválido');
      await repo.registrar(token, plataforma);
    },

    async eliminarToken(token: string) {
      await repo.eliminar(token);
    },

    // Avisa al residente que creó la solicitud. Best-effort: no debe romper el cambio de estado.
    async notificarCambioEstado(s: Solicitud) {
      const mensaje = mensajeCambioEstado(s);
      if (!mensaje) return;
      const tokens = await repo.tokensDe(s.residenteId);
      if (tokens.length === 0) return;
      await send(
        tokens.map((to) => ({
          to,
          ...mensaje,
          sound: 'default',
          channelId: ANDROID_CHANNEL_ID,
          data: { solicitudId: s.id, estado: s.estado },
        })),
      );
    },
  };
}
