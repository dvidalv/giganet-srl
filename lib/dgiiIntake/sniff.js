/**
 * Content checks for DGII intake uploads: the declared MIME type and file name
 * come from the browser, so look at the file's first bytes instead.
 */

function startsWith(bytes, signature, offset = 0) {
  if (!bytes || bytes.length < offset + signature.length) return false;
  return signature.every((b, i) => bytes[offset + i] === b);
}

const ascii = (s) => Array.from(s, (c) => c.charCodeAt(0));

export function looksLikePdf(bytes) {
  // %PDF- may follow a few junk bytes in real-world files; allow up to 1 KB.
  const sig = ascii("%PDF-");
  const limit = Math.min(bytes?.length || 0, 1024);
  for (let i = 0; i + sig.length <= limit; i++) {
    if (startsWith(bytes, sig, i)) return true;
  }
  return false;
}

export function looksLikeImage(bytes) {
  return (
    startsWith(bytes, [0xff, 0xd8, 0xff]) || // JPEG
    startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) || // PNG
    startsWith(bytes, ascii("GIF8")) || // GIF
    (startsWith(bytes, ascii("RIFF")) && startsWith(bytes, ascii("WEBP"), 8)) // WebP
  );
}

/** PKCS#12 is DER: an ASN.1 SEQUENCE (0x30) with a long-form length. */
export function looksLikePkcs12(bytes) {
  return startsWith(bytes, [0x30]) && (bytes[1] & 0x80) === 0x80;
}

/**
 * @param {string} slot
 * @param {"raw"|"image"} resourceType
 * @param {Uint8Array} bytes first bytes of the file (≥ 16 recommended)
 */
export function contentMatchesSlot(slot, resourceType, bytes) {
  if (slot === "certificadoP12") return looksLikePkcs12(bytes);
  if (resourceType === "raw") return looksLikePdf(bytes);
  return looksLikeImage(bytes);
}

/** Read up to `max` bytes from the start of a URL without downloading it all. */
export async function fetchHeadBytes(url, max = 1024) {
  const res = await fetch(url);
  if (!res.ok || !res.body) {
    throw new Error(`HTTP ${res.status}`);
  }
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (total < max) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.length;
    }
  } finally {
    reader.cancel().catch(() => {});
  }
  const out = new Uint8Array(Math.min(total, max));
  let offset = 0;
  for (const c of chunks) {
    const take = Math.min(c.length, out.length - offset);
    out.set(c.subarray(0, take), offset);
    offset += take;
    if (offset >= out.length) break;
  }
  return out;
}
