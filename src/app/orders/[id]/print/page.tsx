import { notFound, redirect } from "next/navigation";
import { PrintToolbar } from "@/components/print-toolbar";
import { WorkOrderSheet } from "@/components/work-order-sheet";
import { getSession } from "@/lib/auth";
import { getOrderById } from "@/lib/db";

export default async function WorkOrderPrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ line?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { id } = await params;
  const { line: lineId } = await searchParams;

  const order = await getOrderById(id);
  if (!order) notFound();

  const lines = lineId
    ? order.lines.filter((line) => line.id === lineId)
    : order.lines;

  if (lines.length === 0) notFound();

  return (
    <div className="min-h-screen bg-white py-6 print:py-0">
      <WorkOrderSheet order={order} lines={lines} />
      <PrintToolbar />
    </div>
  );
}
