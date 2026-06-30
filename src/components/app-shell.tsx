"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutAction } from "@/app/actions";
import { canCreateOrders, roleLabel } from "@/lib/permissions";
import type { SessionUser } from "@/lib/types";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", labelKo: "대시보드" },
  { href: "/orders", label: "Orders", labelKo: "주문목록" },
  { href: "/orders/new", label: "New Order", labelKo: "신규주문", labOnly: true },
];

export function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-8">
            <Link href="/dashboard" className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-sm font-bold text-white">
                SC
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">SmileCAD</p>
                <p className="text-xs text-slate-500">IDOC NT-TAINER Portal</p>
              </div>
            </Link>
            <nav className="hidden items-center gap-1 md:flex">
              {NAV_ITEMS.filter(
                (item) => !item.labOnly || canCreateOrders(user.role)
              ).map((item) => {
                const active = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "bg-teal-50 text-teal-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    {item.label}
                    <span className="ml-1 text-xs text-slate-400">{item.labelKo}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-slate-900">{user.name}</p>
              <p className="text-xs text-slate-500">
                {user.organization}
                <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase tracking-wide">
                  {roleLabel(user.role)}
                </span>
              </p>
            </div>
            <form action={logoutAction}>
              <button
                type="submit"
                className="rounded-md border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
              >
                Logout
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
