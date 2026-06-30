"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { updateLineStatusAction, updateOrderStatusAction } from "@/app/actions";
import type { Order, OrderLine, OrderStatus } from "@/lib/types";
import { SMILECAD_TRANSITIONS, STATUS_CONFIG } from "@/lib/constants";
import { archLabel } from "@/lib/order-form-utils";
import { formatCaseNumberList, getOrderDisplayTitle } from "@/lib/order-display";
import { formatCompletionDate } from "@/lib/due-date";
import {
  downloadAllStl,
  downloadCsv,
  downloadStlManifest,
} from "@/lib/order-downloads";
import { StatusBadge } from "@/components/ui";

function downloadStlFile(orderId: string, lineId: string, filename: string) {
  const a = document.createElement("a");
  a.href = `/api/stl/${orderId}/${lineId}`;
  a.download = filename;
  a.click();
}

function DetailItem({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-0.5 text-sm text-slate-900">{value}</p>
    </div>
  );
}

function BatchActionsBar({
  order,
  uploadedCount,
  loading,
  onBulkStatus,
}: {
  order: Order;
  uploadedCount: number;
  loading: boolean;
  onBulkStatus: (status: OrderStatus) => void;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-sm font-semibold text-slate-800">
        Batch Actions / 묶음 작업
      </p>
      <p className="mt-1 text-xs text-slate-500">
        {order.lines.length} cases in this submission · 개별 케이스는 아래 카드에서
        작업하세요
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {uploadedCount > 0 ? (
          <button
            type="button"
            onClick={() => downloadAllStl(order.id)}
            className="rounded-md bg-teal-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-700"
          >
            Download All STL (ZIP)
          </button>
        ) : (
          <span className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-500">
            STL not uploaded yet
          </span>
        )}
        <Link
          href={`/orders/${order.id}/print`}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-md border border-teal-600 bg-white px-3 py-1.5 text-sm font-medium text-teal-700 hover:bg-teal-50"
        >
          Print All Work Orders / 작업지시서 전체
        </Link>
      </div>
      <div className="mt-4 border-t border-slate-200 pt-4">
        <p className="mb-2 text-xs font-semibold text-slate-600">
          Update All Lines / 전체 상태 변경
        </p>
        <div className="flex flex-wrap gap-2">
          {SMILECAD_TRANSITIONS.map((status) => (
            <button
              key={status}
              type="button"
              disabled={loading}
              onClick={() => onBulkStatus(status)}
              className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              {STATUS_CONFIG[status].label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function CaseCard({
  order,
  line,
  isManufacturer,
  isSingleCase,
  loading,
  onLineStatus,
}: {
  order: Order;
  line: OrderLine;
  isManufacturer: boolean;
  isSingleCase: boolean;
  loading: boolean;
  onLineStatus: (lineId: string, status: OrderStatus, tracking?: string) => void;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {!isSingleCase && (
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-100 text-xs font-bold text-teal-700">
              {line.lineNo}
            </span>
          )}
          <span className="font-medium text-slate-900">{line.caseNo}</span>
        </div>
        <StatusBadge status={line.status} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DetailItem label="Date / 접수일" value={line.receivedDate} />
        <DetailItem
          label="Due Date / 완료일"
          value={formatCompletionDate(line.receivedDate)}
        />
        <DetailItem label="Arch" value={archLabel(line.arch)} />
        <DetailItem label="Type" value={line.orderType} />
        <DetailItem label="Scope" value={line.scope} />
        <DetailItem label="Qty" value={line.quantity} />
        <DetailItem label="Product" value={line.product} />
        <DetailItem label="Thickness" value={line.thickness} />
        <DetailItem label="Memo" value={line.memo ?? "—"} />
      </div>

      <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
        <div>
          <p className="text-xs font-medium text-slate-500">STL Filename</p>
          <code className="mt-1 block break-all rounded-md bg-slate-100 px-3 py-2 text-xs text-teal-700">
            {line.stlFilename}
          </code>
        </div>

        {(isManufacturer || line.stlUploaded) && (
          <div
            className={
              isManufacturer && isSingleCase
                ? "rounded-lg border border-teal-200 bg-teal-50/50 p-4"
                : undefined
            }
          >
            {isManufacturer && isSingleCase && (
              <p className="mb-3 text-sm font-semibold text-teal-900">
                Production / 제작 작업
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              {line.stlUploaded ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      downloadStlFile(order.id, line.id, line.stlFilename)
                    }
                    className="rounded-md bg-teal-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-700"
                  >
                    Download STL
                  </button>
                  {isManufacturer && (
                    <Link
                      href={`/orders/${order.id}/print?line=${line.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-md border border-teal-600 bg-white px-3 py-1.5 text-sm font-medium text-teal-700 hover:bg-teal-50"
                    >
                      Print Work Order / 작업지시서
                    </Link>
                  )}
                </>
              ) : (
                <span className="text-sm text-slate-400">STL not uploaded</span>
              )}
              {line.trackingNumber && (
                <span className="text-xs text-slate-500">
                  Tracking: {line.trackingNumber}
                </span>
              )}
            </div>

            {isManufacturer && (
              <div
                className={
                  isSingleCase
                    ? "mt-4 border-t border-teal-200/80 pt-4"
                    : "mt-3 rounded-lg bg-slate-50 p-3"
                }
              >
                <p className="mb-2 text-xs font-semibold text-slate-600">
                  Update Status / 상태 변경
                </p>
                <LineStatusUpdater
                  currentStatus={line.status}
                  disabled={loading}
                  onUpdate={(status, tracking) =>
                    onLineStatus(line.id, status, tracking)
                  }
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function OrderDetailClient({
  order: initialOrder,
  isManufacturer,
}: {
  order: Order;
  isManufacturer: boolean;
}) {
  const router = useRouter();
  const [order, setOrder] = useState(initialOrder);
  const [loading, setLoading] = useState(false);

  const uploadedCount = order.lines.filter((l) => l.stlUploaded).length;
  const isMultiCase = order.lines.length > 1;

  async function handleBulkStatus(status: OrderStatus) {
    setLoading(true);
    const result = await updateOrderStatusAction(order.id, status);
    if (result && "order" in result && result.order) {
      setOrder(result.order);
      router.refresh();
    }
    setLoading(false);
  }

  async function handleLineStatus(
    lineId: string,
    status: OrderStatus,
    tracking?: string
  ) {
    setLoading(true);
    const result = await updateLineStatusAction(order.id, lineId, status, tracking);
    if (result && "order" in result && result.order) {
      setOrder(result.order);
      router.refresh();
    }
    setLoading(false);
  }

  async function handleExportCsv() {
    const { exportOrderCsvAction } = await import("@/app/actions");
    const result = await exportOrderCsvAction(order.id);
    if (result && "csv" in result && result.csv) {
      downloadCsv(result.csv, result.filename ?? "order.csv");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">
              {getOrderDisplayTitle(order)}
            </h1>
            <StatusBadge status={order.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {order.organization} · {new Date(order.createdAt).toLocaleString()}
            {isMultiCase && (
              <> · {formatCaseNumberList(order.lines.map((l) => l.caseNo))}</>
            )}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            STL {uploadedCount}/{order.lines.length} uploaded
            {isMultiCase && <> · {order.lines.length} cases</>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!isManufacturer && uploadedCount > 0 && (
            <button
              type="button"
              onClick={() => downloadAllStl(order.id)}
              className="rounded-md bg-teal-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-700"
            >
              Download All STL (ZIP)
            </button>
          )}
          <button
            type="button"
            onClick={() => downloadStlManifest([order])}
            className="rounded-md border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
          >
            STL Manifest
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="rounded-md border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
          >
            Export CSV
          </button>
        </div>
      </div>

      {isManufacturer && isMultiCase && (
        <BatchActionsBar
          order={order}
          uploadedCount={uploadedCount}
          loading={loading}
          onBulkStatus={handleBulkStatus}
        />
      )}

      <div className="space-y-4">
        {order.lines.map((line) => (
          <CaseCard
            key={line.id}
            order={order}
            line={line}
            isManufacturer={isManufacturer}
            isSingleCase={!isMultiCase}
            loading={loading}
            onLineStatus={handleLineStatus}
          />
        ))}
      </div>
    </div>
  );
}

function LineStatusUpdater({
  currentStatus,
  disabled,
  onUpdate,
}: {
  currentStatus: OrderStatus;
  disabled: boolean;
  onUpdate: (status: OrderStatus, tracking?: string) => void;
}) {
  const [status, setStatus] = useState(currentStatus);
  const [tracking, setTracking] = useState("");

  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="min-w-0 flex-1">
        <label className="mb-1 block text-xs text-slate-500">Status</label>
        <select
          value={status}
          disabled={disabled}
          onChange={(e) => setStatus(e.target.value as OrderStatus)}
          className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm"
        >
          {SMILECAD_TRANSITIONS.map((s) => (
            <option key={s} value={s}>
              {STATUS_CONFIG[s].label}
            </option>
          ))}
        </select>
      </div>
      {status === "shipped" && (
        <div className="min-w-0 flex-1">
          <label className="mb-1 block text-xs text-slate-500">Tracking #</label>
          <input
            type="text"
            placeholder="Tracking number"
            value={tracking}
            onChange={(e) => setTracking(e.target.value)}
            className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm"
          />
        </div>
      )}
      <button
        type="button"
        disabled={disabled}
        onClick={() => onUpdate(status, tracking)}
        className="rounded-md bg-teal-600 px-4 py-1.5 text-sm text-white hover:bg-teal-700 disabled:opacity-50"
      >
        Update
      </button>
    </div>
  );
}
