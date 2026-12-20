import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { anularPagoIguala } from "@/lib/folios/igualaService";
import { leerJson, respuestaErrorFolios } from "@/lib/folios/http";

/** PATCH /api/users/[id]/folios/iguala/pagos/[pagoId] - Anular un pago. Body: { motivo } (solo admin) */
export async function PATCH(request, { params }) {
  const check = await requireAdmin();
  if (check.error) return check.error;
  const { id, pagoId } = await params;
  try {
    const body = await leerJson(request);
    return NextResponse.json(
      await anularPagoIguala({ empresaId: id, pagoId, motivo: body.motivo, admin: check.admin }),
    );
  } catch (err) {
    return respuestaErrorFolios(err, "PATCH /api/users/[id]/folios/iguala/pagos/[pagoId]");
  }
}
