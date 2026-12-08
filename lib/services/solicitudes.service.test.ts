import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createSolicitudesService } from './solicitudes.service';
import type { SolicitudesRepository } from '@/lib/repositories/solicitudes.repository';
import type { EstadoSolicitud, Perfil, Solicitud } from '@/types/solicitud';

const ID = '3f1c2a8e-5b6d-4c7e-9f0a-1b2c3d4e5f60';

const admin: Perfil = { id: 'admin-1', nombre: 'Admin', apartamento: null, rol: 'administrador' };
const residente: Perfil = { id: 'res-1', nombre: 'Ana', apartamento: '101', rol: 'residente' };

const solicitud = (estado: EstadoSolicitud, residenteId = residente.id): Solicitud => ({
  id: ID,
  residenteId,
  residenteNombre: 'Ana',
  apartamento: '101',
  tipoServicio: 'plomeria',
  descripcion: 'Fuga de agua bajo el lavaplatos',
  estado,
  fechaCreacion: '2026-12-08T00:00:00Z',
  fechaActualizacion: '2026-12-08T00:00:00Z',
  totalAdjuntos: 0,
});

function mockRepo(estadoActual: EstadoSolicitud | null): SolicitudesRepository {
  return {
    listar: vi.fn(async () => []),
    contarPorEstado: vi.fn(async () => ({ pendiente: 2, en_proceso: 1, finalizada: 3 })),
    obtener: vi.fn(async () => (estadoActual ? solicitud(estadoActual) : null)),
    crear: vi.fn(async () => solicitud('pendiente')),
    actualizarEstado: vi.fn(async (_id, estado) => solicitud(estado)),
  };
}

describe('SolicitudesService.actualizarEstado', () => {
  let repo: SolicitudesRepository;

  beforeEach(() => {
    repo = mockRepo('pendiente');
  });

  it('actualiza cuando la transición es válida', async () => {
    const result = await createSolicitudesService(repo).actualizarEstado(admin, ID, 'en_proceso');
    expect(result.estado).toBe('en_proceso');
    expect(repo.actualizarEstado).toHaveBeenCalledWith(ID, 'en_proceso');
  });

  it('lanza INVALID_TRANSITION (409) y no toca el repositorio si la transición es inválida', async () => {
    await expect(
      createSolicitudesService(repo).actualizarEstado(admin, ID, 'finalizada'),
    ).rejects.toMatchObject({ code: 'INVALID_TRANSITION', status: 409 });
    expect(repo.actualizarEstado).not.toHaveBeenCalled();
  });

  it('no permite cambiar una solicitud finalizada', async () => {
    repo = mockRepo('finalizada');
    await expect(
      createSolicitudesService(repo).actualizarEstado(admin, ID, 'en_proceso'),
    ).rejects.toMatchObject({ code: 'INVALID_TRANSITION' });
    expect(repo.actualizarEstado).not.toHaveBeenCalled();
  });

  it('un residente no puede cambiar el estado (403)', async () => {
    await expect(
      createSolicitudesService(repo).actualizarEstado(residente, ID, 'en_proceso'),
    ).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 });
    expect(repo.obtener).not.toHaveBeenCalled();
  });

  it('rechaza estados que no existen (400)', async () => {
    await expect(
      createSolicitudesService(repo).actualizarEstado(admin, ID, 'cancelada'),
    ).rejects.toMatchObject({ code: 'INVALID_STATUS', status: 400 });
  });

  it('devuelve NOT_FOUND si la solicitud no existe', async () => {
    repo = mockRepo(null);
    await expect(
      createSolicitudesService(repo).actualizarEstado(admin, ID, 'en_proceso'),
    ).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 });
  });
});

describe('SolicitudesService.crear', () => {
  it('un administrador no puede crear solicitudes (403)', async () => {
    const repo = mockRepo(null);
    await expect(
      createSolicitudesService(repo).crear(admin, { tipoServicio: 'plomeria', descripcion: 'Fuga de agua' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(repo.crear).not.toHaveBeenCalled();
  });

  it('rechaza tipos de servicio no permitidos', async () => {
    const repo = mockRepo(null);
    await expect(
      createSolicitudesService(repo).crear(residente, { tipoServicio: 'jardineria', descripcion: 'Podar el jardín' }),
    ).rejects.toMatchObject({ code: 'INVALID_SERVICE_TYPE', status: 400 });
  });

  it('crea a nombre del residente autenticado', async () => {
    const repo = mockRepo(null);
    await createSolicitudesService(repo).crear(residente, { tipoServicio: 'plomeria', descripcion: 'Fuga de agua' });
    expect(repo.crear).toHaveBeenCalledWith({
      residenteId: residente.id,
      tipoServicio: 'plomeria',
      descripcion: 'Fuga de agua',
    });
  });
});

describe('SolicitudesService.resumen', () => {
  it('suma el total y el admin cuenta todas las solicitudes', async () => {
    const repo = mockRepo(null);
    const r = await createSolicitudesService(repo).resumen(admin);
    expect(r).toEqual({ total: 6, pendiente: 2, en_proceso: 1, finalizada: 3 });
    expect(repo.contarPorEstado).toHaveBeenCalledWith({ residenteId: undefined });
  });

  it('el residente solo cuenta las propias', async () => {
    const repo = mockRepo(null);
    await createSolicitudesService(repo).resumen(residente);
    expect(repo.contarPorEstado).toHaveBeenCalledWith({ residenteId: residente.id });
  });
});

describe('SolicitudesService.obtener', () => {
  it('un residente no ve solicitudes ajenas (404)', async () => {
    const repo = mockRepo(null);
    repo.obtener = vi.fn(async () => solicitud('pendiente', 'otro-residente'));
    await expect(
      createSolicitudesService(repo).obtener(residente, ID),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
