import { getAuthContext } from '@/lib/auth/get-auth-context';
import { createAdjuntosRepository } from '@/lib/repositories/adjuntos.repository';
import { createSolicitudesRepository } from '@/lib/repositories/solicitudes.repository';
import { createAdjuntosService } from '@/lib/services/adjuntos.service';
import { idSchema } from '@/lib/validation/solicitudes.schema';
import { AppError } from '@/lib/http/errors';
import { ok, fail } from '@/lib/http/responses';

// Algunos clientes Android envían "image/jpg" (no estándar)
const normalizarMime = (t: string) => {
  const tipo = t.toLowerCase();
  return tipo === 'image/jpg' || tipo === 'image/pjpeg' ? 'image/jpeg' : tipo;
};

// POST /api/solicitudes/:id/adjuntos — multipart/form-data, campo "imagenes" (1..5 archivos)
export async function POST(req: Request, ctx: RouteContext<'/api/solicitudes/[id]/adjuntos'>) {
  try {
    const { supabase, perfil } = await getAuthContext(req);
    const { id } = await ctx.params;
    if (!idSchema.safeParse(id).success) throw new AppError('VALIDATION_ERROR', 'ID de solicitud inválido');

    const form = await req.formData().catch(() => {
      throw new AppError('VALIDATION_ERROR', 'Se esperaba multipart/form-data con el campo "imagenes"');
    });
    const archivos = form
      .getAll('imagenes')
      .filter((f): f is File => f instanceof File)
      .map((f) => {
        const type = normalizarMime(f.type);
        // supabase-js usa el tipo propio del Blob (no la opción contentType): se re-etiqueta
        return { type, size: f.size, data: f.slice(0, f.size, type) };
      });

    const service = createAdjuntosService(
      createSolicitudesRepository(supabase),
      createAdjuntosRepository(supabase),
    );
    return ok(await service.subir(perfil, id, archivos), 201);
  } catch (e) {
    return fail(e);
  }
}
