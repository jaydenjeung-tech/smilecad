import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { StatCard } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { getOrders } from "@/lib/db";
import { getOrderDisplayTitle } from "@/lib/order-display";
import { canCreateOrders } from "@/lib/permissions";
import type { OrderStatus } from "@/lib/types";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const orders = await getOrders();
  const totalCases = orders.reduce((sum, o) => sum + o.lines.length, 0);

  const statusCounts: Record<OrderStatus, number> = {
    submitted: 0,
    confirmed: 0,
    in_production: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
  };

  for (const order of orders) {
    for (const line of order.lines) {
      statusCounts[line.status]++;
    }
  }

  const recentOrders = orders.slice(0, 5);

  return (
    <AppShell user={session}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
            <p className="text-sm text-slate-500">
              {session.role === "us_lab"
                ? "Submit and track NT-TAINER orders to SmileCAD Korea"
                : session.role === "admin"
                  ? "Manage orders and submit NT-TAINER cases"
                  : "Manage incoming orders and production workflow"}
            </p>
          </div>
          {canCreateOrders(session.role) && (
            <Link
              href="/orders/new"
              className="rounded-md bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
            >
              + New Order
            </Link>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total Orders" labelKo="총 주문" value={orders.length} />
          <StatCard label="Total Cases" labelKo="총 케이스" value={totalCases} />
          <StatCard
            label="In Production"
            labelKo="제작중"
            value={statusCounts.in_production}
            accent="text-amber-600"
          />
          <StatCard
            label="Shipped"
            labelKo="배송중"
            value={statusCounts.shipped}
            accent="text-purple-600"
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-slate-900">Case Status Overview</h2>
            <div className="mt-4 space-y-3">
              {(
                [
                  "submitted",
                  "confirmed",
                  "in_production",
                  "shipped",
                  "delivered",
                ] as OrderStatus[]
              ).map((status) => (
                <div key={status} className="flex items-center justify-between">
                  <span className="text-sm capitalize text-slate-600">
                    {status.replace("_", " ")}
                  </span>
                  <div className="flex items-center gap-3">
                    <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-teal-500"
                        style={{
                          width: `${totalCases ? (statusCounts[status] / totalCases) * 100 : 0}%`,
                        }}
                      />
                    </div>
                    <span className="w-8 text-right text-sm font-medium">
                      {statusCounts[status]}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Recent Orders</h2>
              <Link href="/orders" className="text-sm text-teal-600 hover:text-teal-700">
                View all →
              </Link>
            </div>
            {recentOrders.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No orders yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {recentOrders.map((order) => (
                  <li key={order.id}>
                    <Link
                      href={`/orders/${order.id}`}
                      className="flex items-center justify-between py-3 hover:bg-slate-50"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          {getOrderDisplayTitle(order)}
                        </p>
                        <p className="text-xs text-slate-500">
                          {order.lines.length} case(s) ·{" "}
                          {new Date(order.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="text-xs capitalize text-slate-500">
                        {order.status.replace("_", " ")}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
