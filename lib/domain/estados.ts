import type { EstadoSolicitud } from '@/types/solicitud';

export const ESTADO_INICIAL: EstadoSolicitud = 'pendiente';

const TRANSICIONES: Record<EstadoSolicitud, readonly EstadoSolicitud[]> = {
  pendiente: ['en_proceso'],
  en_proceso: ['finalizada'],
  finalizada: [],
};

export function canTransition(from: EstadoSolicitud, to: EstadoSolicitud): boolean {
  return TRANSICIONES[from].includes(to);
}

export function siguienteEstado(actual: EstadoSolicitud): EstadoSolicitud | null {
  return TRANSICIONES[actual][0] ?? null;
}

export function esEstadoFinal(estado: EstadoSolicitud): boolean {
  return TRANSICIONES[estado].length === 0;
}
