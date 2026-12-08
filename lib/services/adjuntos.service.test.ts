import { describe, it, expect, vi } from 'vitest';
import { createAdjuntosService, MAX_BYTES, type ArchivoEntrante } from './adjuntos.service';
import type { AdjuntosRepository } from '@/lib/repositories/adjuntos.repository';
import type { SolicitudesRepository } from '@/lib/repositories/solicitudes.repository';
import type { Perfil, Solicitud } from '@/types/solicitud';

const residente: Perfil = { id: 'res-1', nombre: 'Ana', apartamento: '101', rol: 'residente' };
const admin: Perfil = { id: 'adm-1', nombre: 'Admin', apartamento: null, rol: 'administrador' };

const solicitud = { id: 'sol-1', residenteId: 'res-1', estado: 'pendiente' } as Solicitud;
const foto = (type = 'image/jpeg', size = 1000): ArchivoEntrante => ({ type, size, data: new Blob(['x']) });

function setup(existentes = 0, owner = 'res-1') {
  const solicitudes = {
    obtener: vi.fn(async () => ({ ...solicitud, residenteId: owner })),
  } as unknown as SolicitudesRepository;
  const adjuntos: AdjuntosRepository = {
    listar: vi.fn(async () => []),
    contar: vi.fn(async () => existentes),
    subir: vi.fn(async ({ path, mimeType }) => ({ id: path, url: 'https://x', mimeType, createdAt: '' })),
  };
  const service = createAdjuntosService(solicitudes, adjuntos, () => 'uuid');
  return { service, adjuntos };
}

describe('AdjuntosService.subir', () => {
  it('sube las fotos dentro de la carpeta del residente', async () => {
    const { service, adjuntos } = setup();
    await service.subir(residente, 'sol-1', [foto('image/jpeg'), foto('image/png')]);
    expect(adjuntos.subir).toHaveBeenCalledTimes(2);
    expect(adjuntos.subir).toHaveBeenCalledWith(expect.objectContaining({ path: 'res-1/sol-1/uuid.jpg' }));
    expect(adjuntos.subir).toHaveBeenCalledWith(expect.objectContaining({ path: 'res-1/sol-1/uuid.png' }));
  });

  it('rechaza formatos que no son imagen', async () => {
    const { service, adjuntos } = setup();
    await expect(service.subir(residente, 'sol-1', [foto('application/pdf')])).rejects.toMatchObject({
      code: 'INVALID_FILE',
    });
    expect(adjuntos.subir).not.toHaveBeenCalled();
  });

  it('rechaza imágenes de más de 5 MB', async () => {
    const { service } = setup();
    await expect(service.subir(residente, 'sol-1', [foto('image/jpeg', MAX_BYTES + 1)])).rejects.toMatchObject({
      code: 'INVALID_FILE',
    });
  });

  it('no permite superar 5 fotos por solicitud', async () => {
    const { service, adjuntos } = setup(4);
    await expect(service.subir(residente, 'sol-1', [foto(), foto()])).rejects.toMatchObject({
      code: 'INVALID_FILE',
      details: { disponibles: 1 },
    });
    expect(adjuntos.subir).not.toHaveBeenCalled();
  });

  it('un residente no puede adjuntar a solicitudes ajenas (404)', async () => {
    const { service } = setup(0, 'otro');
    await expect(service.subir(residente, 'sol-1', [foto()])).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('el administrador no adjunta fotos (403)', async () => {
    const { service } = setup();
    await expect(service.subir(admin, 'sol-1', [foto()])).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
