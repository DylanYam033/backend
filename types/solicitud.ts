export const ESTADOS = ['pendiente', 'en_proceso', 'finalizada'] as const;
export type EstadoSolicitud = (typeof ESTADOS)[number];

export const TIPOS_SERVICIO = ['plomeria', 'electricidad', 'cerrajeria', 'otro'] as const;
export type TipoServicio = (typeof TIPOS_SERVICIO)[number];

export type Rol = 'residente' | 'administrador';

export interface Perfil {
  id: string;
  nombre: string;
  apartamento: string | null;
  rol: Rol;
}

export interface Solicitud {
  id: string;
  residenteId: string;
  residenteNombre: string;
  apartamento: string;
  tipoServicio: TipoServicio;
  descripcion: string;
  estado: EstadoSolicitud;
  fechaCreacion: string;
  fechaActualizacion: string;
}
