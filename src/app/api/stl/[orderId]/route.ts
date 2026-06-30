import { ZipArchive } from "archiver";
import { PassThrough, Readable } from "node:stream";
import { getSession } from "@/lib/auth";
import { getOrderById } from "@/lib/db";
import { downloadStlFile } from "@/lib/stl-storage";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const session = await getSession();
  if (!session) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { orderId } = await params;
  const order = await getOrderById(orderId);
  if (!order) {
    return new Response("Order not found", { status: 404 });
  }

  const linesWithStl = order.lines.filter((line) => line.stlUploaded);

  if (linesWithStl.length === 0) {
    return new Response("No STL files found for this order", { status: 404 });
  }

  const passThrough = new PassThrough();
  const archive = new ZipArchive({ zlib: { level: 9 } });
  archive.pipe(passThrough);

  for (const line of linesWithStl) {
    const buffer = await downloadStlFile(orderId, line.id);
    if (buffer) {
      archive.append(buffer, { name: line.stlFilename });
    }
  }

  await archive.finalize();

  const webStream = Readable.toWeb(passThrough) as ReadableStream;

  return new Response(webStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${order.orderNumber}-stl.zip"`,
    },
  });
}
