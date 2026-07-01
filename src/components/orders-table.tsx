"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { exportSelectedOrdersCsvAction, updateOrderStatusAction } from "@/app/actions";
import type { Order, OrderStatus } from "@/lib/types";
import {
  formatCaseNumberList,
  formatOrderArch,
  formatOrderMemo,
  getOrderDisplayTitle,
} from "@/lib/order-display";
import {
  filterAndSortOrders,
  nextSortDirection,
  type OrdersSortKey,
  type SortDirection,
} from "@/lib/orders-table-utils";
import { formatOrderDueDate } from "@/lib/due-date";
import { SMILECAD_TRANSITIONS, STATUS_CONFIG } from "@/lib/constants";
import {
  downloadCsv,
  downloadSelectedStl,
  downloadStlManifest,
  openPrintWorkOrders,
} from "@/lib/order-downloads";
import { StatusBadge } from "@/components/ui";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function SortableHeader({
  label,
  labelKo,
  sortKey,
  activeSortKey,
  sortDirection,
  onSort,
  align = "left",
}: {
  label: string;
  labelKo: string;
  sortKey: OrdersSortKey;
  activeSortKey: OrdersSortKey;
  sortDirection: SortDirection;
  onSort: (key: OrdersSortKey) => void;
  align?: "left" | "center";
}) {
  const isActive = activeSortKey === sortKey;
  const alignClass = align === "center" ? "text-center" : "text-left";

  return (
    <th
      scope="col"
      className={`whitespace-nowrap px-4 py-3 ${alignClass} text-xs font-semibold uppercase tracking-wide text-slate-600`}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`group inline-flex items-center gap-1 rounded-md px-1 py-0.5 transition-colors hover:bg-slate-200/60 hover:text-slate-900 ${
          align === "center" ? "mx-auto" : ""
        } ${isActive ? "text-teal-700" : ""}`}
      >
        <span>
          {label} <span className="font-normal text-slate-400">{labelKo}</span>
        </span>
        <span
          className={`text-[10px] leading-none ${
            isActive ? "text-teal-600" : "text-slate-300 group-hover:text-slate-400"
          }`}
          aria-hidden
        >
          {isActive ? (sortDirection === "asc" ? "▲" : "▼") : "↕"}
        </span>
      </button>
    </th>
  );
}

function TableActionsBar({
  selectedOrders,
  isManufacturer,
  loading,
  onClearSelection,
  onBulkStatus,
  onDownloadStl,
  onStlManifest,
  onExportCsv,
  onPrint,
}: {
  selectedOrders: Order[];
  isManufacturer: boolean;
  loading: boolean;
  onClearSelection: () => void;
  onBulkStatus: (status: OrderStatus) => void;
  onDownloadStl: () => void;
  onStlManifest: () => void;
  onExportCsv: () => void;
  onPrint: () => void;
}) {
  const count = selectedOrders.length;
  const hasSelection = count > 0;
  const uploadedCount = selectedOrders.reduce(
    (sum, order) => sum + order.lines.filter((l) => l.stlUploaded).length,
    0
  );
  const hasUploadedStl = uploadedCount > 0;

  return (
    <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-sm text-slate-600">
          {hasSelection ? (
            <>
              <span className="font-semibold text-slate-900">{count}</span>건 선택 · 선택한
              주문 모두 포함
              {hasUploadedStl && (
                <span className="ml-2 text-xs text-slate-500">
                  · STL {uploadedCount} uploaded
                </span>
              )}
            </>
          ) : (
            <span className="text-slate-500">
              주문을 선택한 뒤 작업하세요 / Select orders to run actions
            </span>
          )}
        </p>
        {hasSelection && (
          <button
            type="button"
            onClick={onClearSelection}
            className="text-xs text-teal-600 hover:text-teal-700"
          >
            Clear selection
          </button>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {hasUploadedStl ? (
          <button
            type="button"
            disabled={!hasSelection || loading}
            onClick={onDownloadStl}
            className="rounded-md bg-teal-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Download STL (ZIP)
          </button>
        ) : (
          <span className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-400">
            STL not uploaded
          </span>
        )}
        <button
          type="button"
          disabled={!hasSelection || loading}
          onClick={onStlManifest}
          className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          STL Manifest
        </button>
        <button
          type="button"
          disabled={!hasSelection || loading}
          onClick={onExportCsv}
          className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Export CSV
        </button>
        {isManufacturer && (
          <button
            type="button"
            disabled={!hasSelection || loading}
            onClick={onPrint}
            className="rounded-md border border-teal-600 bg-white px-3 py-1.5 text-sm font-medium text-teal-700 hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Print Work Orders / 작업지시서
          </button>
        )}
      </div>
      {isManufacturer && (
        <div className="mt-3 border-t border-slate-200 pt-3">
          <p className="mb-2 text-xs font-semibold text-slate-600">
            Update Status / 상태 변경
          </p>
          <div className="flex flex-wrap gap-2">
            {SMILECAD_TRANSITIONS.map((status) => (
              <button
                key={status}
                type="button"
                disabled={!hasSelection || loading}
                onClick={() => onBulkStatus(status)}
                className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {STATUS_CONFIG[status].label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function OrdersTable({
  orders,
  isManufacturer,
}: {
  orders: Order[];
  isManufacturer: boolean;
}) {
  const router = useRouter();
  const selectAllRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<OrdersSortKey>("submitted");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  const visibleOrders = useMemo(
    () => filterAndSortOrders(orders, query, sortKey, sortDirection),
    [orders, query, sortKey, sortDirection]
  );

  const selectedOrders = useMemo(
    () => orders.filter((order) => selectedIds.has(order.id)),
    [orders, selectedIds]
  );

  const visibleIds = useMemo(
    () => new Set(visibleOrders.map((order) => order.id)),
    [visibleOrders]
  );

  const allVisibleSelected =
    visibleOrders.length > 0 &&
    visibleOrders.every((order) => selectedIds.has(order.id));
  const someVisibleSelected =
    visibleOrders.some((order) => selectedIds.has(order.id)) && !allVisibleSelected;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someVisibleSelected;
    }
  }, [someVisibleSelected]);

  function handleSort(key: OrdersSortKey) {
    setSortDirection((current) => nextSortDirection(sortKey, key, current));
    setSortKey(key);
  }

  function toggleOrder(orderId: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(orderId)) {
        next.delete(orderId);
      } else {
        next.add(orderId);
      }
      return next;
    });
  }

  function toggleAllVisible() {
    if (allVisibleSelected) {
      setSelectedIds((current) => {
        const next = new Set(current);
        for (const id of visibleIds) {
          next.delete(id);
        }
        return next;
      });
    } else {
      setSelectedIds((current) => {
        const next = new Set(current);
        for (const id of visibleIds) {
          next.add(id);
        }
        return next;
      });
    }
  }

  async function handleBulkStatus(status: OrderStatus) {
    if (selectedOrders.length === 0) return;
    setLoading(true);
    for (const order of selectedOrders) {
      await updateOrderStatusAction(order.id, status);
    }
    router.refresh();
    setLoading(false);
  }

  async function handleExportCsv() {
    if (selectedOrders.length === 0) return;
    setLoading(true);
    const result = await exportSelectedOrdersCsvAction(
      selectedOrders.map((order) => order.id)
    );
    if (result && "csv" in result && result.csv) {
      downloadCsv(result.csv, result.filename ?? "orders.csv");
    }
    setLoading(false);
  }

  function handleDownloadStl() {
    const orderIds = selectedOrders
      .filter((order) => order.lines.some((line) => line.stlUploaded))
      .map((order) => order.id);
    downloadSelectedStl(orderIds);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative min-w-0 flex-1 sm:max-w-md">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search case no., org, status… / 케이스번호, 조직 검색"
            className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
          />
          <svg
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        </div>
        <p className="text-sm text-slate-500">
          {query.trim() ? (
            <>
              <span className="font-medium text-slate-700">{visibleOrders.length}</span> of{" "}
              {orders.length} orders
            </>
          ) : (
            <>
              <span className="font-medium text-slate-700">{orders.length}</span> orders
            </>
          )}
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <TableActionsBar
          selectedOrders={selectedOrders}
          isManufacturer={isManufacturer}
          loading={loading}
          onClearSelection={() => setSelectedIds(new Set())}
          onBulkStatus={handleBulkStatus}
          onDownloadStl={handleDownloadStl}
          onStlManifest={() => downloadStlManifest(selectedOrders)}
          onExportCsv={handleExportCsv}
          onPrint={() => openPrintWorkOrders(selectedOrders.map((order) => order.id))}
        />
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th scope="col" className="w-10 px-3 py-3">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleAllVisible}
                    aria-label="Select all visible orders"
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                </th>
                <SortableHeader
                  label="Case No."
                  labelKo="케이스"
                  sortKey="caseNo"
                  activeSortKey={sortKey}
                  sortDirection={sortDirection}
                  onSort={handleSort}
                />
                <SortableHeader
                  label="Submitted"
                  labelKo="접수일"
                  sortKey="submitted"
                  activeSortKey={sortKey}
                  sortDirection={sortDirection}
                  onSort={handleSort}
                />
                <SortableHeader
                  label="Due Date"
                  labelKo="완료일"
                  sortKey="dueDate"
                  activeSortKey={sortKey}
                  sortDirection={sortDirection}
                  onSort={handleSort}
                />
                <SortableHeader
                  label="Arch"
                  labelKo="악궁"
                  sortKey="arch"
                  activeSortKey={sortKey}
                  sortDirection={sortDirection}
                  onSort={handleSort}
                />
                <SortableHeader
                  label="Cases"
                  labelKo="건수"
                  sortKey="cases"
                  activeSortKey={sortKey}
                  sortDirection={sortDirection}
                  onSort={handleSort}
                  align="center"
                />
                <SortableHeader
                  label="STL"
                  labelKo="업로드"
                  sortKey="stl"
                  activeSortKey={sortKey}
                  sortDirection={sortDirection}
                  onSort={handleSort}
                  align="center"
                />
                <SortableHeader
                  label="Memo"
                  labelKo="메모"
                  sortKey="memo"
                  activeSortKey={sortKey}
                  sortDirection={sortDirection}
                  onSort={handleSort}
                />
                <SortableHeader
                  label="Status"
                  labelKo="상태"
                  sortKey="status"
                  activeSortKey={sortKey}
                  sortDirection={sortDirection}
                  onSort={handleSort}
                />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleOrders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-sm text-slate-500">
                    No orders match your search. / 검색 결과가 없습니다.
                  </td>
                </tr>
              ) : (
                visibleOrders.map((order) => {
                  const uploadedCount = order.lines.filter((l) => l.stlUploaded).length;
                  const caseNos = order.lines.map((l) => l.caseNo);
                  const caseList = formatCaseNumberList(caseNos);
                  const showCaseList =
                    caseList && caseList !== getOrderDisplayTitle(order);
                  const isSelected = selectedIds.has(order.id);
                  const memoText = formatOrderMemo(order);

                  return (
                    <tr
                      key={order.id}
                      onClick={() => router.push(`/orders/${order.id}`)}
                      className={`cursor-pointer transition-colors hover:bg-teal-50/40 ${
                        isSelected ? "bg-teal-50/60" : ""
                      }`}
                    >
                      <td
                        className="px-3 py-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleOrder(order.id)}
                          aria-label={`Select ${getOrderDisplayTitle(order)}`}
                          className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">
                          {getOrderDisplayTitle(order)}
                        </p>
                        {showCaseList && (
                          <p className="mt-0.5 text-xs text-slate-500">{caseList}</p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                        {formatDate(order.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-800">
                        {formatOrderDueDate(order)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                        {formatOrderArch(order)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center text-slate-700">
                        {order.lines.length}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center">
                        <span
                          className={
                            uploadedCount === order.lines.length
                              ? "font-medium text-teal-700"
                              : uploadedCount > 0
                                ? "text-amber-700"
                                : "text-slate-400"
                          }
                        >
                          {uploadedCount}/{order.lines.length}
                        </span>
                      </td>
                      <td
                        className="max-w-[12rem] truncate px-4 py-3 text-slate-600"
                        title={memoText !== "—" ? memoText : undefined}
                      >
                        {memoText}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <StatusBadge status={order.status} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
