import { NextResponse } from "next/server";
import { hashApiKey } from "@/utils/apiKey";
import User from "@/app/models/user";
import { obtenerAvisoIguala } from "@/lib/folios/igualaService";

function getApiKeyFromRequest(request) {
  const authHeader = request.headers.get("authorization");
  const bearer = authHeader?.replace(/^Bearer\s+/i, "").trim();
  if (bearer) return bearer;
  return request.headers.get("x-api-key")?.trim() ?? null;
}

async function getUserIdByApiKey(apiKey) {
  const keyHash = apiKey ? hashApiKey(apiKey) : null;
  if (!keyHash) return null;
  const user = await User.findOne({ apiKeyHash: keyHash }).select("_id").lean();
  return user?._id?.toString() ?? null;
}

/**
 * POST /api/comprobantes/estado-iguala
 * Aviso de la iguala mensual para el sistema del cliente (punto de venta).
 * Autorización: SOLO API Key (Authorization: Bearer <api_key> o X-API-Key). Sin body.
 * Respuesta: { status: "success", aviso: null | { estado, periodo, vencimiento, bloqueo,
 *   diasParaVencer, diasParaBloqueo } } con estado POR_VENCER | VENCIDO | BLOQUEADO.
 */
export async function POST(request) {
  try {
    const userId = await getUserIdByApiKey(getApiKeyFromRequest(request));
    if (!userId) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ status: "success", aviso: await obtenerAvisoIguala(userId) });
  } catch (err) {
    console.error("[comprobantes/estado-iguala] Error:", err);
    return NextResponse.json({ error: "Error al consultar la iguala" }, { status: 500 });
  }
}
