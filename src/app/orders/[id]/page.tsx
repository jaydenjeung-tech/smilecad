import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { OrderDetailClient } from "@/components/order-detail";
import { getSession } from "@/lib/auth";
import { getOrderById } from "@/lib/db";
import { canManageProduction } from "@/lib/permissions";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { id } = await params;
  const order = await getOrderById(id);
  if (!order) notFound();

  return (
    <AppShell user={session}>
      <div className="space-y-4">
        <Link href="/orders" className="text-sm text-teal-600 hover:text-teal-700">
          ← Back to orders
        </Link>
        <OrderDetailClient
          order={order}
          isManufacturer={canManageProduction(session.role)}
        />
      </div>
    </AppShell>
  );
}
