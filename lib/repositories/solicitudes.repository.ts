import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { AppError } from '@/lib/http/errors';
import type { EstadoSolicitud, Solicitud, TipoServicio } from '@/types/solicitud';

const SELECT = `id, residente_id, apartamento, tipo_servicio, descripcion, estado,
  fecha_creacion, fecha_actualizacion, perfiles!solicitudes_residente_id_fkey(nombre)`;

interface SolicitudRow {
  id: string;
  residente_id: string;
  apartamento: string;
  tipo_servicio: TipoServicio;
  descripcion: string;
  estado: EstadoSolicitud;
  fecha_creacion: string;
  fecha_actualizacion: string;
  perfiles: { nombre: string } | null;
}

const toSolicitud = (r: SolicitudRow): Solicitud => ({
  id: r.id,
  residenteId: r.residente_id,
  residenteNombre: r.perfiles?.nombre ?? '—',
  apartamento: r.apartamento,
  tipoServicio: r.tipo_servicio,
  descripcion: r.descripcion,
  estado: r.estado,
  fechaCreacion: r.fecha_creacion,
  fechaActualizacion: r.fecha_actualizacion,
});

// Traduce los errores que levanta la DB (triggers / RLS) a errores de la API.
function toAppError(error: PostgrestError): Error {
  if (error.code === 'P0001') return new AppError('INVALID_TRANSITION', error.message);
  if (error.code === '42501') return new AppError('FORBIDDEN', 'Operación no permitida');
  if (error.code === 'PGRST116') return new AppError('NOT_FOUND', 'La solicitud no existe');
  return error;
}

export interface SolicitudesRepository {
  listar(filtros: { estado?: EstadoSolicitud; residenteId?: string }): Promise<Solicitud[]>;
  obtener(id: string): Promise<Solicitud | null>;
  crear(input: { residenteId: string; tipoServicio: TipoServicio; descripcion: string }): Promise<Solicitud>;
  actualizarEstado(id: string, estado: EstadoSolicitud): Promise<Solicitud>;
}

export function createSolicitudesRepository(db: SupabaseClient): SolicitudesRepository {
  return {
    async listar({ estado, residenteId }) {
      let q = db.from('solicitudes').select(SELECT).order('fecha_creacion', { ascending: false });
      if (estado) q = q.eq('estado', estado);
      if (residenteId) q = q.eq('residente_id', residenteId); // además de RLS
      const { data, error } = await q.overrideTypes<SolicitudRow[], { merge: false }>();
      if (error) throw toAppError(error);
      return (data ?? []).map(toSolicitud);
    },

    async obtener(id) {
      const { data, error } = await db
        .from('solicitudes')
        .select(SELECT)
        .eq('id', id)
        .maybeSingle()
        .overrideTypes<SolicitudRow, { merge: false }>();
      if (error) throw toAppError(error);
      return data ? toSolicitud(data) : null;
    },

    async crear({ residenteId, tipoServicio, descripcion }) {
      // apartamento, edificio_id, estado y fechas los asigna el trigger BEFORE INSERT
      const { data, error } = await db
        .from('solicitudes')
        .insert({ residente_id: residenteId, tipo_servicio: tipoServicio, descripcion, apartamento: '' })
        .select(SELECT)
        .single()
        .overrideTypes<SolicitudRow, { merge: false }>();
      if (error) throw toAppError(error);
      return toSolicitud(data);
    },

    async actualizarEstado(id, estado) {
      const { data, error } = await db
        .from('solicitudes')
        .update({ estado })
        .eq('id', id)
        .select(SELECT)
        .single()
        .overrideTypes<SolicitudRow, { merge: false }>();
      if (error) throw toAppError(error);
      return toSolicitud(data);
    },
  };
}
