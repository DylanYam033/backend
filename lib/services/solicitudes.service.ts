import { AppError } from '@/lib/http/errors';
import { canTransition } from '@/lib/domain/estados';
import { isEstado, isTipoServicio } from '@/lib/validation/solicitudes.schema';
import type { SolicitudesRepository } from '@/lib/repositories/solicitudes.repository';
import { TIPOS_SERVICIO, type Perfil } from '@/types/solicitud';

export function createSolicitudesService(repo: SolicitudesRepository) {
  return {
    async crear(perfil: Perfil, input: { tipoServicio: string; descripcion: string }) {
      if (perfil.rol !== 'residente')
        throw new AppError('FORBIDDEN', 'Solo los residentes pueden registrar solicitudes');
      if (!isTipoServicio(input.tipoServicio))
        throw new AppError(
          'INVALID_SERVICE_TYPE',
          `Tipo de servicio no permitido. Valores: ${TIPOS_SERVICIO.join(', ')}`,
        );
      return repo.crear({
        residenteId: perfil.id,
        tipoServicio: input.tipoServicio,
        descripcion: input.descripcion,
      });
    },

    async listar(perfil: Perfil, estado?: string | null) {
      if (estado && !isEstado(estado))
        throw new AppError('INVALID_STATUS', `Estado no válido: ${estado}`);
      return repo.listar({
        estado: estado && isEstado(estado) ? estado : undefined,
        residenteId: perfil.rol === 'residente' ? perfil.id : undefined,
      });
    },

    async resumen(perfil: Perfil) {
      const porEstado = await repo.contarPorEstado({
        residenteId: perfil.rol === 'residente' ? perfil.id : undefined,
      });
      const total = Object.values(porEstado).reduce((a, b) => a + b, 0);
      return { total, ...porEstado };
    },

    async obtener(perfil: Perfil, id: string) {
      const s = await repo.obtener(id);
      // 404 (no 403) para no revelar la existencia de solicitudes ajenas
      if (!s || (perfil.rol === 'residente' && s.residenteId !== perfil.id))
        throw new AppError('NOT_FOUND', 'La solicitud no existe');
      return s;
    },

    async actualizarEstado(perfil: Perfil, id: string, nuevo: string) {
      if (perfil.rol !== 'administrador')
        throw new AppError('FORBIDDEN', 'Solo los administradores pueden actualizar el estado');
      if (!isEstado(nuevo)) throw new AppError('INVALID_STATUS', `Estado no válido: ${nuevo}`);

      const actual = await repo.obtener(id);
      if (!actual) throw new AppError('NOT_FOUND', 'La solicitud no existe');
      if (!canTransition(actual.estado, nuevo))
        throw new AppError(
          'INVALID_TRANSITION',
          `No se puede pasar de '${actual.estado}' a '${nuevo}'`,
          { estadoActual: actual.estado, estadoSolicitado: nuevo },
        );

      return repo.actualizarEstado(id, nuevo);
    },
  };
}
