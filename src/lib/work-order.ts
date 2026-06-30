import type { OrderLine, OrderType } from "./types";

const ORDER_TYPE_LABELS: Record<
  OrderType,
  { en: string; ko: string; code: string }
> = {
  normal: { en: "Normal", ko: "일반", code: "N" },
  sample: { en: "Sample", ko: "샘플", code: "S" },
  remake: { en: "Remake", ko: "리메이크", code: "R" },
};

export function orderTypeLabel(orderType: OrderType): string {
  const t = ORDER_TYPE_LABELS[orderType];
  return `${t.ko} / ${t.en} (${t.code})`;
}

export function archWorkOrderLabel(arch: OrderLine["arch"]): string {
  return arch === "upper" ? "상 / Upper (U)" : "하 / Lower (L)";
}

export function formatPrintDate(iso: string): string {
  return new Date(iso).toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export function formatPrintDateTime(date = new Date()): string {
  return date.toLocaleString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
