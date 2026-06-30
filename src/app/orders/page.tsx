import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { ExportAllButton } from "@/components/export-button";
import { OrdersTable } from "@/components/orders-table";
import { EmptyState } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { getOrders } from "@/lib/db";
import { canCreateOrders, canManageProduction } from "@/lib/permissions";

export default async function OrdersPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const orders = await getOrders();

  return (
    <AppShell user={session}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Orders</h1>
            <p className="text-sm text-slate-500">
              NT-TAINER case orders · 주문 목록
            </p>
          </div>
          <div className="flex gap-2">
            <ExportAllButton />
            {canCreateOrders(session.role) && (
              <Link
                href="/orders/new"
                className="rounded-md bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
              >
                + New Order
              </Link>
            )}
          </div>
        </div>

        {orders.length === 0 ? (
          <EmptyState
            title="No orders yet"
            description="Submit your first NT-TAINER order to SmileCAD Korea."
            action={
              canCreateOrders(session.role) ? (
                <Link
                  href="/orders/new"
                  className="inline-block rounded-md bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
                >
                  Create Order
                </Link>
              ) : undefined
            }
          />
        ) : (
          <OrdersTable
            orders={orders}
            isManufacturer={canManageProduction(session.role)}
          />
        )}
      </div>
    </AppShell>
  );
}
