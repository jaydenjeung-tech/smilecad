import { ZipArchive } from "archiver";
import { PassThrough, Readable } from "node:stream";
import { getSession } from "@/lib/auth";
import { getOrderById } from "@/lib/db";
import { downloadStlFile } from "@/lib/stl-storage";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const idsParam = searchParams.get("ids");
  if (!idsParam) {
    return new Response("Missing order ids", { status: 400 });
  }

  const orderIds = [...new Set(idsParam.split(",").map((id) => id.trim()).filter(Boolean))];
  if (orderIds.length === 0) {
    return new Response("Missing order ids", { status: 400 });
  }

  const passThrough = new PassThrough();
  const archive = new ZipArchive({ zlib: { level: 9 } });
  archive.pipe(passThrough);

  let fileCount = 0;
  let singleOrderNumber: string | null = null;

  for (const orderId of orderIds) {
    const order = await getOrderById(orderId);
    if (!order) continue;
    if (orderIds.length === 1) singleOrderNumber = order.orderNumber;

    for (const line of order.lines.filter((l) => l.stlUploaded)) {
      const buffer = await downloadStlFile(orderId, line.id);
      if (buffer) {
        const name =
          orderIds.length === 1
            ? line.stlFilename
            : `${order.orderNumber}/${line.stlFilename}`;
        archive.append(buffer, { name });
        fileCount++;
      }
    }
  }

  if (fileCount === 0) {
    return new Response("No STL files found for selected orders", { status: 404 });
  }

  await archive.finalize();

  const webStream = Readable.toWeb(passThrough) as ReadableStream;
  const filename =
    orderIds.length === 1 && singleOrderNumber
      ? `${singleOrderNumber}-stl.zip`
      : `smilecad-${orderIds.length}-orders-stl.zip`;

  return new Response(webStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
