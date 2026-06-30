import type { OrderStatus } from "@/lib/types";
import { STATUS_CONFIG } from "@/lib/constants";

export function StatusBadge({ status }: { status: OrderStatus }) {
  const config = STATUS_CONFIG[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${config.color}`}
    >
      {config.label}
      <span className="ml-1 opacity-60">{config.labelKo}</span>
    </span>
  );
}

export function StatCard({
  label,
  labelKo,
  value,
  accent,
}: {
  label: string;
  labelKo: string;
  value: number;
  accent?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">
        {label} <span className="text-slate-400">{labelKo}</span>
      </p>
      <p className={`mt-1 text-3xl font-bold ${accent ?? "text-slate-900"}`}>
        {value}
      </p>
    </div>
  );
}

export function PrivacyNotice() {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <strong>Privacy Notice / 개인정보 안내:</strong> Do not enter patient name,
      clinic name, doctor name, email, phone, or address. 환자·치과·의사·연락처 등
      개인정보 입력 금지.
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
      <p className="text-lg font-medium text-slate-900">{title}</p>
      <p className="mt-2 text-sm text-slate-500">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
