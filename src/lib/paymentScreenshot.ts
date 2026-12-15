import crypto from "node:crypto";
import { del, get, put } from "@vercel/blob";

export const MAX_PAYMENT_SCREENSHOT_BYTES = 500 * 1024; // 500 KB

const ALLOWED_IMAGE_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const VERCEL_REQ_CONTEXT_SYMBOL = Symbol.for("@vercel/request-context");

function getTrustedVercelOidcToken(): string | null {
  const envToken = process.env.VERCEL_OIDC_TOKEN?.trim();
  if (envToken) return envToken;

  const ctxStore = (
    globalThis as Record<
      symbol,
      { get?: () => { headers?: Record<string, string | undefined> } } | undefined
    >
  )[VERCEL_REQ_CONTEXT_SYMBOL];
  const ctxToken = ctxStore?.get?.()?.headers?.["x-vercel-oidc-token"]?.trim();
  return ctxToken || null;
}

export function isPrivateBlobConfigured(): boolean {
  const rwToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (rwToken) return true;
  const oidcToken = getTrustedVercelOidcToken();
  const storeId = process.env.BLOB_STORE_ID?.trim();
  return Boolean(oidcToken && storeId);
}

export function detectImageMimeFromBytes(bytes: Uint8Array): string | null {
  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

export async function validatePaymentScreenshotFile(
  file: File
): Promise<{ ok: true; bytes: Buffer; mimeType: string; ext: string } | { ok: false; error: string; status: number }> {
  if (!file || file.size === 0) {
    return { ok: false, error: "Selected payment screenshot file is empty.", status: 400 };
  }
  if (file.size > MAX_PAYMENT_SCREENSHOT_BYTES) {
    return {
      ok: false,
      error: "Payment screenshot must be 500 KB or smaller.",
      status: 400,
    };
  }

  const declaredMime = file.type.toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TO_EXT[declaredMime]) {
    return {
      ok: false,
      error: "Payment screenshot must be a JPEG, PNG, or WebP image.",
      status: 400,
    };
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = Buffer.from(arrayBuffer);
  if (bytes.length > MAX_PAYMENT_SCREENSHOT_BYTES) {
    return {
      ok: false,
      error: "Payment screenshot must be 500 KB or smaller.",
      status: 400,
    };
  }

  const detectedMime = detectImageMimeFromBytes(bytes);
  if (!detectedMime || detectedMime !== declaredMime) {
    return {
      ok: false,
      error: "File contents do not match a valid JPEG, PNG, or WebP image.",
      status: 400,
    };
  }

  return {
    ok: true,
    bytes,
    mimeType: detectedMime,
    ext: ALLOWED_IMAGE_MIME_TO_EXT[detectedMime],
  };
}

export async function uploadPrivatePaymentScreenshot(params: {
  reference: string;
  bytes: Buffer;
  mimeType: string;
  ext: string;
}): Promise<string> {
  const safeRef = params.reference.replace(/[^A-Z0-9-]/gi, "");
  const pathname = `payment-proofs/${safeRef}-${crypto.randomUUID()}.${params.ext}`;
  const blob = await put(pathname, params.bytes, {
    access: "private",
    contentType: params.mimeType,
    addRandomSuffix: false,
  });
  return blob.pathname;
}

export async function getPrivatePaymentScreenshot(pathname: string) {
  return get(pathname, { access: "private", useCache: false });
}

export async function deletePrivatePaymentScreenshot(pathname: string | null | undefined): Promise<void> {
  if (!pathname) return;
  try {
    await del(pathname);
  } catch {
    // Best-effort cleanup to avoid masking primary transaction errors.
  }
}
