import type { Order } from "@/lib/types";
import { getOrderDisplayTitle } from "@/lib/order-display";

export function downloadCsv(csv: string, filename: string) {
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadStlManifest(orders: Order[]) {
  const header = "STL Filename\tCase No.\tArch\tScope\tQty\n";
  const content = orders
    .flatMap((order) =>
      order.lines.map(
        (line) =>
          `${line.stlFilename}\t${line.caseNo}\t${line.arch}\t${line.scope}\t${line.quantity}`
      )
    )
    .join("\n");
  const blob = new Blob([header + content], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const label =
    orders.length === 1
      ? getOrderDisplayTitle(orders[0]!)
      : `smilecad-${orders.length}-orders`;
  a.href = url;
  a.download = `${label}-stl-manifest.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadAllStl(orderId: string) {
  const a = document.createElement("a");
  a.href = `/api/stl/${orderId}`;
  a.click();
}

export function downloadSelectedStl(orderIds: string[]) {
  if (orderIds.length === 0) return;
  const a = document.createElement("a");
  a.href = `/api/stl/bulk?ids=${encodeURIComponent(orderIds.join(","))}`;
  a.click();
}

export function openPrintWorkOrders(orderIds: string[]) {
  if (orderIds.length === 0) return;
  if (orderIds.length === 1) {
    window.open(`/orders/${orderIds[0]}/print`, "_blank", "noopener,noreferrer");
    return;
  }
  window.open(
    `/orders/print?ids=${encodeURIComponent(orderIds.join(","))}`,
    "_blank",
    "noopener,noreferrer"
  );
}
