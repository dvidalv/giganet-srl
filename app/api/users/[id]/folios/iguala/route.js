import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { configurarIguala, obtenerIgualaEmpresa } from "@/lib/folios/igualaService";
import { leerJson, respuestaErrorFolios } from "@/lib/folios/http";

/** GET /api/users/[id]/folios/iguala - Configuración, estado y pagos de iguala (solo admin) */
export async function GET(request, { params }) {
  const check = await requireAdmin();
  if (check.error) return check.error;
  const { id } = await params;
  try {
    return NextResponse.json(await obtenerIgualaEmpresa(id));
  } catch (err) {
    return respuestaErrorFolios(err, "GET /api/users/[id]/folios/iguala");
  }
}

/**
 * PATCH /api/users/[id]/folios/iguala - Activar/desactivar o cambiar la iguala (solo admin).
 * Body: { activa?, monto?, diaVencimiento?, diasGracia?, periodoInicio? (AAAA-MM), motivo? }
 */
export async function PATCH(request, { params }) {
  const check = await requireAdmin();
  if (check.error) return check.error;
  const { id } = await params;
  try {
    const body = await leerJson(request);
    const { motivo, ...cambios } = body || {};
    const permitidos = ["activa", "monto", "diaVencimiento", "diasGracia", "periodoInicio"];
    const filtrados = Object.fromEntries(
      Object.entries(cambios).filter(([k]) => permitidos.includes(k)),
    );
    return NextResponse.json(
      await configurarIguala({ empresaId: id, cambios: filtrados, motivo, admin: check.admin }),
    );
  } catch (err) {
    return respuestaErrorFolios(err, "PATCH /api/users/[id]/folios/iguala");
  }
}
