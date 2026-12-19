import { NextResponse } from "next/server";
import { signedDownloadForFileMeta } from "@/lib/dgiiIntake/signedDownload";
import {
  ALLOWED_SLOTS,
  loadOpenIntakeForUpload,
} from "@/lib/dgiiIntake/uploadRules";

/**
 * GET ?slot= — short-lived URL so the client can preview a file they uploaded
 * (PDFs cannot be served from the stored Cloudinary delivery URL).
 */
export async function GET(request, { params }) {
  const { token } = await params;
  const loaded = await loadOpenIntakeForUpload(token, { forWrite: false });
  if (loaded.error) return loaded.error;
  const intake = loaded.intake;

  const slot = new URL(request.url).searchParams.get("slot") || "";
  if (!ALLOWED_SLOTS.has(slot) || slot === "certificadoP12") {
    return NextResponse.json({ error: "Slot inválido" }, { status: 400 });
  }

  let meta = intake.files?.[slot];
  if (slot === "cedulaFrente" && !meta?.publicId && !meta?.url) {
    meta = intake.files?.cedula;
  }

  try {
    const result = await signedDownloadForFileMeta(meta, slot);
    return NextResponse.json({ url: result.url });
  } catch (err) {
    const status = err?.status || 500;
    if (status !== 404) {
      console.error("DGII intake preview:", err?.message || err);
    }
    return NextResponse.json(
      {
        error:
          status === 404
            ? "Archivo no subido todavía"
            : "No se pudo abrir el archivo",
      },
      { status }
    );
  }
}
