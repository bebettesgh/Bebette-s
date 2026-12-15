import { NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/adminAuth";
import { getPrivatePaymentScreenshot } from "@/lib/paymentScreenshot";
import { prisma } from "@/lib/prisma";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminRole(req, ["admin"]);
  if ("response" in auth) return auth.response;

  const { id } = await params;
  const order = await prisma.order.findUnique({
    where: { id },
    select: { id: true, reference: true, paymentScreenshotPath: true },
  });

  if (!order || !order.paymentScreenshotPath) {
    return NextResponse.json({ error: "Payment screenshot not found." }, { status: 404 });
  }

  try {
    const result = await getPrivatePaymentScreenshot(order.paymentScreenshotPath);
    if (!result || result.statusCode !== 200 || !result.stream) {
      return NextResponse.json({ error: "Payment screenshot not found in storage." }, { status: 404 });
    }

    return new NextResponse(result.stream, {
      status: 200,
      headers: {
        "Content-Type": result.blob.contentType || "application/octet-stream",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Could not retrieve private payment screenshot." },
      { status: 502 }
    );
  }
}
