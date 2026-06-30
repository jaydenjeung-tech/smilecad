import { getSession } from "@/lib/auth";
import { getOrderById } from "@/lib/db";
import { downloadStlFile } from "@/lib/stl-storage";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ orderId: string; lineId: string }> }
) {
  const session = await getSession();
  if (!session) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { orderId, lineId } = await params;
  const order = await getOrderById(orderId);
  if (!order) {
    return new Response("Order not found", { status: 404 });
  }

  const line = order.lines.find((l) => l.id === lineId);
  if (!line) {
    return new Response("Case not found", { status: 404 });
  }

  if (!line.stlUploaded) {
    return new Response("STL file not found", { status: 404 });
  }

  const buffer = await downloadStlFile(orderId, lineId);
  if (!buffer) {
    return new Response("STL file not found", { status: 404 });
  }

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${line.stlFilename}"`,
      "Content-Length": String(buffer.length),
    },
  });
}
