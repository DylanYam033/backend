import { ESTADOS, TIPOS_SERVICIO } from '@/types/solicitud';

const errorResponse = (description: string, code: string, message: string) => ({
  description,
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/ErrorResponse' },
      example: { error: { code, message } },
    },
  },
});

const unauthenticated = errorResponse('No autenticado o token inválido', 'UNAUTHENTICATED', 'Debe iniciar sesión');
const internal = errorResponse('Error inesperado', 'INTERNAL_ERROR', 'Error inesperado procesando la solicitud');
const idParam = {
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'string', format: 'uuid' },
  description: 'ID de la solicitud',
};

export const openApiSpec = {
  openapi: '3.1.0',
  info: {
    title: 'CareMe — API de Solicitudes de Mantenimiento',
    version: '1.0.0',
    description:
      'API REST consumida por la app móvil (residentes) y el panel web (administradores).\n\n' +
      'Autenticación: `Authorization: Bearer <access_token>` de Supabase Auth. ' +
      'El backend usa el JWT del usuario, por lo que RLS aplica también a cada consulta.\n\n' +
      'Flujo de estados: `pendiente → en_proceso → finalizada` (terminal).',
  },
  servers: [{ url: '/', description: 'Servidor actual' }],
  security: [{ bearerAuth: [] }],
  tags: [{ name: 'Solicitudes' }, { name: 'Notificaciones' }],
  paths: {
    '/api/solicitudes': {
      get: {
        tags: ['Solicitudes'],
        summary: 'Listar solicitudes',
        description: 'Residente: solo las propias. Administrador: todas. Ordenadas por fecha de creación descendente.',
        parameters: [
          {
            name: 'estado',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: [...ESTADOS] },
            description: 'Filtrar por estado',
          },
        ],
        responses: {
          200: {
            description: 'Lista de solicitudes',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { data: { type: 'array', items: { $ref: '#/components/schemas/Solicitud' } } },
                },
              },
            },
          },
          400: errorResponse('Estado no válido', 'INVALID_STATUS', 'Estado no válido: cancelada'),
          401: unauthenticated,
          500: internal,
        },
      },
      post: {
        tags: ['Solicitudes'],
        summary: 'Crear solicitud (residente)',
        description:
          'El residente, apartamento, edificio, estado (`pendiente`) y fechas los asigna el servidor a partir del usuario autenticado.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CrearSolicitud' },
              example: { tipoServicio: 'plomeria', descripcion: 'Fuga de agua bajo el lavaplatos' },
            },
          },
        },
        responses: {
          201: {
            description: 'Solicitud creada',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SolicitudResponse' } } },
          },
          400: {
            description: 'Datos inválidos (`VALIDATION_ERROR`) o tipo de servicio no permitido (`INVALID_SERVICE_TYPE`)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                examples: {
                  validacion: {
                    value: {
                      error: {
                        code: 'VALIDATION_ERROR',
                        message: 'Datos inválidos',
                        details: { descripcion: ['La descripción debe tener al menos 10 caracteres'] },
                      },
                    },
                  },
                  tipoServicio: {
                    value: {
                      error: {
                        code: 'INVALID_SERVICE_TYPE',
                        message: `Tipo de servicio no permitido. Valores: ${TIPOS_SERVICIO.join(', ')}`,
                      },
                    },
                  },
                },
              },
            },
          },
          401: unauthenticated,
          403: errorResponse('El usuario no es residente', 'FORBIDDEN', 'Solo los residentes pueden registrar solicitudes'),
          500: internal,
        },
      },
    },
    '/api/solicitudes/resumen': {
      get: {
        tags: ['Solicitudes'],
        summary: 'Conteo de solicitudes por estado',
        description: 'Residente: solo las propias. Administrador: todas.',
        responses: {
          200: {
            description: 'Conteos',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { data: { $ref: '#/components/schemas/ResumenEstados' } },
                },
                example: { data: { total: 6, pendiente: 2, en_proceso: 1, finalizada: 3 } },
              },
            },
          },
          401: unauthenticated,
          500: internal,
        },
      },
    },
    '/api/solicitudes/{id}': {
      get: {
        tags: ['Solicitudes'],
        summary: 'Detalle de una solicitud',
        description: 'Dueño o administrador. Una solicitud ajena responde 404 para no revelar su existencia.',
        parameters: [idParam],
        responses: {
          200: {
            description: 'Solicitud',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SolicitudResponse' } } },
          },
          400: errorResponse('ID con formato inválido', 'VALIDATION_ERROR', 'ID de solicitud inválido'),
          401: unauthenticated,
          404: errorResponse('No existe o es ajena', 'NOT_FOUND', 'La solicitud no existe'),
          500: internal,
        },
      },
    },
    '/api/solicitudes/{id}/adjuntos': {
      post: {
        tags: ['Solicitudes'],
        summary: 'Adjuntar fotos (residente dueño)',
        description:
          'multipart/form-data con uno o más archivos en el campo `imagenes`. JPG, PNG, WEBP o HEIC; máx. 5 MB c/u y 5 fotos por solicitud. ' +
          'Se guardan en un bucket privado; el detalle devuelve URLs firmadas con expiración.',
        parameters: [idParam],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: { imagenes: { type: 'array', items: { type: 'string', format: 'binary' } } },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Fotos subidas',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { data: { type: 'array', items: { $ref: '#/components/schemas/Adjunto' } } } },
              },
            },
          },
          400: errorResponse('Archivo inválido o límite superado', 'INVALID_FILE', 'Una solicitud admite máximo 5 fotos'),
          401: unauthenticated,
          403: errorResponse('El usuario no es residente', 'FORBIDDEN', 'Solo el residente que creó la solicitud puede adjuntar fotos'),
          404: errorResponse('No existe o es ajena', 'NOT_FOUND', 'La solicitud no existe'),
          500: internal,
        },
      },
    },
    '/api/push-tokens': {
      post: {
        tags: ['Notificaciones'],
        summary: 'Registrar dispositivo para notificaciones push',
        description: 'Token de Expo Push del dispositivo. Si el token pertenecía a otro usuario, se reasigna al autenticado.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['token'],
                properties: { token: { type: 'string' }, plataforma: { type: 'string', enum: ['ios', 'android'] } },
              },
              example: { token: 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]', plataforma: 'android' },
            },
          },
        },
        responses: {
          201: { description: 'Registrado' },
          400: errorResponse('Token inválido', 'VALIDATION_ERROR', 'Token de notificaciones inválido'),
          401: unauthenticated,
        },
      },
      delete: {
        tags: ['Notificaciones'],
        summary: 'Eliminar dispositivo (al cerrar sesión)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['token'], properties: { token: { type: 'string' } } },
            },
          },
        },
        responses: { 200: { description: 'Eliminado' }, 401: unauthenticated },
      },
    },
    '/api/solicitudes/{id}/estado': {
      patch: {
        tags: ['Solicitudes'],
        summary: 'Cambiar estado (administrador)',
        description: 'Transiciones permitidas: `pendiente → en_proceso` y `en_proceso → finalizada`.',
        parameters: [idParam],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['estado'],
                properties: { estado: { type: 'string', enum: [...ESTADOS] } },
              },
              example: { estado: 'en_proceso' },
            },
          },
        },
        responses: {
          200: {
            description: 'Solicitud actualizada',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SolicitudResponse' } } },
          },
          400: errorResponse('Estado no válido o body incompleto', 'INVALID_STATUS', 'Estado no válido: cancelada'),
          401: unauthenticated,
          403: errorResponse('El usuario no es administrador', 'FORBIDDEN', 'Solo los administradores pueden actualizar el estado'),
          404: errorResponse('No existe', 'NOT_FOUND', 'La solicitud no existe'),
          409: {
            description: 'Transición no permitida',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  error: {
                    code: 'INVALID_TRANSITION',
                    message: "No se puede pasar de 'pendiente' a 'finalizada'",
                    details: { estadoActual: 'pendiente', estadoSolicitado: 'finalizada' },
                  },
                },
              },
            },
          },
          500: internal,
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'access_token de Supabase Auth (signInWithPassword).',
      },
    },
    schemas: {
      Solicitud: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          residenteId: { type: 'string', format: 'uuid' },
          residenteNombre: { type: 'string', example: 'Ana Residente' },
          apartamento: { type: 'string', example: '101' },
          tipoServicio: { type: 'string', enum: [...TIPOS_SERVICIO] },
          descripcion: { type: 'string' },
          estado: { type: 'string', enum: [...ESTADOS] },
          fechaCreacion: { type: 'string', format: 'date-time' },
          fechaActualizacion: { type: 'string', format: 'date-time' },
          totalAdjuntos: { type: 'integer' },
          adjuntos: { type: 'array', items: { $ref: '#/components/schemas/Adjunto' }, description: 'Solo en GET /api/solicitudes/{id}' },
        },
      },
      Adjunto: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          url: { type: 'string', description: 'URL firmada, expira en 1 hora' },
          mimeType: { type: 'string', example: 'image/jpeg' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      ResumenEstados: {
        type: 'object',
        properties: {
          total: { type: 'integer' },
          ...Object.fromEntries(ESTADOS.map((e) => [e, { type: 'integer' }])),
        },
      },
      SolicitudResponse: {
        type: 'object',
        properties: { data: { $ref: '#/components/schemas/Solicitud' } },
      },
      CrearSolicitud: {
        type: 'object',
        required: ['tipoServicio', 'descripcion'],
        properties: {
          tipoServicio: { type: 'string', enum: [...TIPOS_SERVICIO] },
          descripcion: { type: 'string', minLength: 10, maxLength: 1000 },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            required: ['code', 'message'],
            properties: {
              code: {
                type: 'string',
                enum: [
                  'VALIDATION_ERROR', 'INVALID_SERVICE_TYPE', 'INVALID_STATUS', 'INVALID_FILE', 'UNAUTHENTICATED',
                  'FORBIDDEN', 'NOT_FOUND', 'INVALID_TRANSITION', 'INTERNAL_ERROR',
                ],
              },
              message: { type: 'string' },
              details: {},
            },
          },
        },
      },
    },
  },
};
