import { notFound, redirect } from "next/navigation";
import { PrintToolbar } from "@/components/print-toolbar";
import {
  flattenOrdersToPrintItems,
  WorkOrderPrintStack,
} from "@/components/work-order-sheet";
import { getSession } from "@/lib/auth";
import { getOrderById } from "@/lib/db";

export default async function BulkWorkOrderPrintPage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { ids: idsParam } = await searchParams;
  if (!idsParam) notFound();

  const orderIds = [...new Set(idsParam.split(",").map((id) => id.trim()).filter(Boolean))];
  if (orderIds.length === 0) notFound();

  const orders = (
    await Promise.all(orderIds.map((id) => getOrderById(id)))
  ).filter((order): order is NonNullable<typeof order> => order !== null);

  if (orders.length === 0) notFound();

  const items = flattenOrdersToPrintItems(orders);

  return (
    <div className="min-h-screen bg-white py-6 print:py-0">
      <WorkOrderPrintStack items={items} />
      <PrintToolbar />
    </div>
  );
}
