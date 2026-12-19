"use client";

import { usePathname } from "next/navigation";
import { GoogleAnalytics } from "@next/third-parties/google";

/**
 * Paths whose URL carries a secret token (DGII intake client and agent links).
 * Google Analytics would record the full URL, so it never loads there.
 */
const PRIVATE_PATH_PREFIXES = ["/dgii-intake"];

export default function AnalyticsGate({ gaId }) {
  const pathname = usePathname() || "";
  if (!gaId) return null;
  if (PRIVATE_PATH_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return null;
  }
  return <GoogleAnalytics gaId={gaId} />;
}
