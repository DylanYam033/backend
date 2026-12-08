import { describe, it, expect, vi } from 'vitest';
import { createNotificacionesService } from './notificaciones.service';
import { mensajeCambioEstado } from '@/lib/domain/notificaciones';
import type { PushTokensRepository } from '@/lib/repositories/push-tokens.repository';
import type { EstadoSolicitud, Solicitud } from '@/types/solicitud';

const solicitud = (estado: EstadoSolicitud): Solicitud => ({
  id: 'sol-1',
  residenteId: 'res-1',
  residenteNombre: 'Ana',
  apartamento: '101',
  tipoServicio: 'plomeria',
  descripcion: 'Fuga de agua bajo el lavaplatos',
  estado,
  fechaCreacion: '2026-12-08T00:00:00Z',
  fechaActualizacion: '2026-12-08T00:00:00Z',
  totalAdjuntos: 0,
});

function mockRepo(tokens: string[]): PushTokensRepository {
  return {
    registrar: vi.fn(async () => {}),
    eliminar: vi.fn(async () => {}),
    tokensDe: vi.fn(async () => tokens),
  };
}

describe('mensajeCambioEstado', () => {
  it('genera un mensaje para en_proceso y finalizada', () => {
    expect(mensajeCambioEstado({ estado: 'en_proceso', tipoServicio: 'plomeria' })?.body).toContain('plomería');
    expect(mensajeCambioEstado({ estado: 'finalizada', tipoServicio: 'electricidad' })?.title).toBe(
      'Tu solicitud fue finalizada',
    );
  });

  it('no notifica el estado inicial', () => {
    expect(mensajeCambioEstado({ estado: 'pendiente', tipoServicio: 'otro' })).toBeNull();
  });
});

describe('NotificacionesService.notificarCambioEstado', () => {
  it('envía un push a cada dispositivo del residente que creó la solicitud', async () => {
    const repo = mockRepo(['ExponentPushToken[a]', 'ExponentPushToken[b]']);
    const send = vi.fn(async () => {});
    await createNotificacionesService(repo, send).notificarCambioEstado(solicitud('en_proceso'));

    expect(repo.tokensDe).toHaveBeenCalledWith('res-1');
    expect(send).toHaveBeenCalledWith([
      expect.objectContaining({ to: 'ExponentPushToken[a]', data: { solicitudId: 'sol-1', estado: 'en_proceso' } }),
      expect.objectContaining({ to: 'ExponentPushToken[b]' }),
    ]);
  });

  it('no envía nada si el residente no tiene dispositivos registrados', async () => {
    const send = vi.fn(async () => {});
    await createNotificacionesService(mockRepo([]), send).notificarCambioEstado(solicitud('finalizada'));
    expect(send).not.toHaveBeenCalled();
  });

  it('rechaza tokens con formato inválido', async () => {
    const repo = mockRepo([]);
    await expect(createNotificacionesService(repo).registrarToken('abc', 'android')).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
    expect(repo.registrar).not.toHaveBeenCalled();
  });
});
