import { z } from 'zod';
import { ESTADOS, TIPOS_SERVICIO, type EstadoSolicitud, type TipoServicio } from '@/types/solicitud';

// tipoServicio y estado se validan como string y luego con isTipoServicio/isEstado
// para poder responder con los códigos específicos INVALID_SERVICE_TYPE / INVALID_STATUS.
export const crearSolicitudSchema = z.object({
  tipoServicio: z.string({ error: 'tipoServicio es obligatorio' }),
  descripcion: z
    .string({ error: 'descripcion es obligatoria' })
    .trim()
    .min(10, 'La descripción debe tener al menos 10 caracteres')
    .max(1000, 'La descripción no puede superar 1000 caracteres'),
});

export const actualizarEstadoSchema = z.object({
  estado: z.string({ error: 'estado es obligatorio' }),
});

export const idSchema = z.uuid('ID de solicitud inválido');

export const isTipoServicio = (v: string): v is TipoServicio =>
  (TIPOS_SERVICIO as readonly string[]).includes(v);

export const isEstado = (v: string): v is EstadoSolicitud =>
  (ESTADOS as readonly string[]).includes(v);
