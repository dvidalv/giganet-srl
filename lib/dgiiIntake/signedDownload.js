import { getCloudinary } from "@/utils/cloudinary";

/**
 * Build a short-lived signed Cloudinary URL for an intake file meta.
 * @param {{ publicId?: string, url?: string, mimeType?: string, originalName?: string }} meta
 * @param {string} slot
 * @param {{ asAttachment?: boolean }} [opts]
 */
export async function signedDownloadForFileMeta(meta, slot, opts = {}) {
  if (!meta?.publicId && !meta?.url) {
    const err = new Error("Archivo no subido todavía");
    err.status = 404;
    throw err;
  }

  const originalName = meta.originalName || slot;

  if (meta.publicId) {
    const cloudinary = await getCloudinary();
    const name = String(meta.originalName || "").toLowerCase();
    const mime = String(meta.mimeType || "").toLowerCase();
    const isRaw =
      slot === "certificadoP12" ||
      mime.includes("pdf") ||
      mime.includes("pkcs12") ||
      name.endsWith(".pdf") ||
      name.endsWith(".p12") ||
      name.endsWith(".pfx");

    const expiresAt = Math.floor(Date.now() / 1000) + 60 * 10;

    if (isRaw) {
      // Authenticated `raw` assets (PDF, P-12) are refused by Cloudinary's
      // delivery CDN (401 "deny or ACL failure") even with a signed URL; the
      // API download URL is the one that serves them.
      const url = cloudinary.utils.private_download_url(meta.publicId, "", {
        resource_type: "raw",
        type: "authenticated",
        expires_at: expiresAt,
        attachment: Boolean(opts.asAttachment),
      });
      return {
        url,
        originalName,
        mimeType: meta.mimeType || "",
      };
    }

    const urlOpts = {
      resource_type: "image",
      type: "authenticated",
      sign_url: true,
      secure: true,
      expires_at: expiresAt,
    };

    if (opts.asAttachment) {
      // Content-Disposition: attachment so browsers download instead of preview
      urlOpts.flags = "attachment";
      const safeName = String(originalName)
        .replace(/[^\w.\-()+ ]+/g, "_")
        .slice(0, 120);
      if (safeName) urlOpts.attachment = safeName;
    }

    const url = cloudinary.url(meta.publicId, urlOpts);

    return {
      url,
      originalName,
      mimeType: meta.mimeType || "",
    };
  }

  return {
    url: meta.url,
    originalName,
    mimeType: meta.mimeType || "",
  };
}
