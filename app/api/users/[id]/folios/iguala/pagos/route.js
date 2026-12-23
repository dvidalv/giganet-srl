import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { registrarPagoIguala } from "@/lib/folios/igualaService";
import { leerJson, respuestaErrorFolios } from "@/lib/folios/http";

/**
 * POST /api/users/[id]/folios/iguala/pagos - Registrar el pago de un mes de iguala (solo admin).
 * Body: { periodo (AAAA-MM), monto?, fechaPago? (AAAA-MM-DD), metodo?, banco?, referencia?, observaciones? }
 */
export async function POST(request, { params }) {
  const check = await requireAdmin();
  if (check.error) return check.error;
  const { id } = await params;
  try {
    const body = await leerJson(request);
    const r = await registrarPagoIguala({
      empresaId: id,
      periodo: body.periodo,
      monto: body.monto,
      fechaPago: body.fechaPago,
      metodo: body.metodo,
      banco: body.banco,
      referencia: body.referencia,
      observaciones: body.observaciones,
      admin: check.admin,
    });
    return NextResponse.json(r, { status: 201 });
  } catch (err) {
    return respuestaErrorFolios(err, "POST /api/users/[id]/folios/iguala/pagos");
  }
}
