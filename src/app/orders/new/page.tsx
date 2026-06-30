import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { OrderForm } from "@/components/order-form";
import { getSession } from "@/lib/auth";
import { canCreateOrders } from "@/lib/permissions";

export default async function NewOrderPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canCreateOrders(session.role)) redirect("/orders");

  return (
    <AppShell user={session}>
      <div className="space-y-6">
        <div>
          <Link href="/orders" className="text-sm text-teal-600 hover:text-teal-700">
            ← Back to orders
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            New Order / 신규 주문
          </h1>
          <p className="text-sm text-slate-500">
            SMILECAD IDOC NT-TAINER Order Form — matches Excel template
          </p>
        </div>
        <OrderForm />
      </div>
    </AppShell>
  );
}
