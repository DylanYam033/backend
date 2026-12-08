import { TIPO_SERVICIO_LABEL, type Solicitud } from '@/types/solicitud';

export interface MensajeNotificacion {
  title: string;
  body: string;
}

// Texto de la notificación que recibe el residente cuando su solicitud cambia de estado.
// pendiente no notifica: es el estado inicial que el propio residente crea.
export function mensajeCambioEstado(
  s: Pick<Solicitud, 'estado' | 'tipoServicio'>,
): MensajeNotificacion | null {
  const servicio = TIPO_SERVICIO_LABEL[s.tipoServicio].toLowerCase();
  switch (s.estado) {
    case 'en_proceso':
      return {
        title: 'Estamos atendiendo tu solicitud',
        body: `Tu solicitud de ${servicio} ya está en proceso. Nosotros nos encargamos.`,
      };
    case 'finalizada':
      return {
        title: 'Tu solicitud fue finalizada',
        body: `Terminamos el servicio de ${servicio}. Gracias por confiar en CareMe.`,
      };
    default:
      return null;
  }
}
