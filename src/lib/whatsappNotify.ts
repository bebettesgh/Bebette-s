export const MAX_CLIENT_SCREENSHOT_BYTES = 500 * 1024;
const ALLOWED_CLIENT_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function validateClientScreenshotFile(file: File | null | undefined): string | null {
  if (!file) return null;
  if (!ALLOWED_CLIENT_MIMES.has(file.type.toLowerCase())) {
    return "Payment screenshot must be a JPEG, PNG, or WebP image.";
  }
  if (file.size > MAX_CLIENT_SCREENSHOT_BYTES) {
    return "Payment screenshot must be 500 KB or smaller.";
  }
  return null;
}

export function buildWhatsAppPaymentNotifyHref(params: {
  reference: string;
  paymentMethod?: string | null;
  paymentProofUrl?: string | null;
}): string {
  const lines = [
    "Hello Bebette's! I have submitted payment proof for my order:",
    `Order Ref: ${params.reference}`,
    `Payment Method: ${params.paymentMethod || "Mobile Money"}`,
    `Transaction ID: ${params.paymentProofUrl || ""}`,
  ].filter(Boolean);

  return `https://wa.me/233553446635?text=${encodeURIComponent(lines.join("\n"))}`;
}
