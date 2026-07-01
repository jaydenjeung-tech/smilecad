import type { Order, OrderStatus } from "./types";
import { STATUS_CONFIG } from "./constants";
import { getOrderDueDateTimestamp, getOrderDueDateRange } from "./due-date";
import { getOrderDisplayTitle } from "./order-display";

export type OrdersSortKey =
  | "caseNo"
  | "submitted"
  | "dueDate"
  | "arch"
  | "cases"
  | "stl"
  | "memo"
  | "status";

export type SortDirection = "asc" | "desc";

const STATUS_SORT_ORDER: Record<OrderStatus, number> = {
  submitted: 0,
  confirmed: 1,
  in_production: 2,
  shipped: 3,
  delivered: 4,
  cancelled: 5,
};

function stlUploadRatio(order: Order): number {
  if (order.lines.length === 0) return 0;
  const uploaded = order.lines.filter((line) => line.stlUploaded).length;
  return uploaded / order.lines.length;
}

function orderSearchText(order: Order): string {
  const status = STATUS_CONFIG[order.status];
  return [
    getOrderDisplayTitle(order),
    ...order.lines.map((line) => line.caseNo),
    order.organization,
    order.createdBy,
    order.status,
    status.label,
    status.labelKo,
    ...getOrderDueDateRange(order),
  ]
    .join(" ")
    .toLowerCase();
}

export function filterOrders(orders: Order[], query: string): Order[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return orders;

  return orders.filter((order) => orderSearchText(order).includes(trimmed));
}

export function sortOrders(
  orders: Order[],
  sortKey: OrdersSortKey,
  direction: SortDirection
): Order[] {
  const sorted = [...orders].sort((a, b) => {
    let cmp = 0;

    switch (sortKey) {
      case "caseNo":
        cmp = getOrderDisplayTitle(a).localeCompare(getOrderDisplayTitle(b), undefined, {
          numeric: true,
        });
        break;
      case "submitted":
        cmp =
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        break;
      case "dueDate":
        cmp = getOrderDueDateTimestamp(a) - getOrderDueDateTimestamp(b);
        break;
      case "arch":
        cmp = (a.lines[0]?.arch ?? "").localeCompare(b.lines[0]?.arch ?? "");
        break;
      case "cases":
        cmp = a.lines.length - b.lines.length;
        break;
      case "stl":
        cmp = stlUploadRatio(a) - stlUploadRatio(b);
        break;
      case "memo":
        cmp = a.lines
          .map((line) => line.memo ?? "")
          .join(" ")
          .localeCompare(b.lines.map((line) => line.memo ?? "").join(" "));
        break;
      case "status":
        cmp = STATUS_SORT_ORDER[a.status] - STATUS_SORT_ORDER[b.status];
        break;
    }

    return direction === "asc" ? cmp : -cmp;
  });

  return sorted;
}

export function filterAndSortOrders(
  orders: Order[],
  query: string,
  sortKey: OrdersSortKey,
  direction: SortDirection
): Order[] {
  return sortOrders(filterOrders(orders, query), sortKey, direction);
}

export function nextSortDirection(
  currentKey: OrdersSortKey,
  clickedKey: OrdersSortKey,
  currentDirection: SortDirection
): SortDirection {
  if (currentKey !== clickedKey) return "asc";
  return currentDirection === "asc" ? "desc" : "asc";
}
