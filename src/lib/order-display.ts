import type { Arch } from "./types";

/** Build order label from case numbers (SC-000001, SC-000001 (+2), …). */
export function formatOrderNumberFromCases(caseNos: string[]): string {
  const unique = [...new Set(caseNos.map((n) => n.trim()).filter(Boolean))];
  if (unique.length === 0) {
    throw new Error("At least one case number is required");
  }
  if (unique.length === 1) return unique[0];
  return `${unique[0]} (+${unique.length - 1})`;
}

export function getOrderDisplayTitle(order: {
  orderNumber: string;
  lines: { caseNo: string }[];
}): string {
  const caseNos = order.lines.map((line) => line.caseNo).filter(Boolean);
  if (caseNos.length > 0) {
    return formatOrderNumberFromCases(caseNos);
  }
  return order.orderNumber;
}

const ARCH_LABELS: Record<Arch, string> = { upper: "상", lower: "하" };

/** Unique arch labels for an order (e.g. "상", "하", "상, 하"). */
export function formatOrderArch(order: { lines: { arch: Arch }[] }): string {
  const arches = [...new Set(order.lines.map((line) => line.arch))];
  if (arches.length === 0) return "—";
  return arches.map((arch) => ARCH_LABELS[arch]).join(", ");
}

/** Combined memo text from all lines (deduplicated). */
export function formatOrderMemo(order: { lines: { memo?: string }[] }): string {
  const memos = [
    ...new Set(
      order.lines.map((line) => line.memo?.trim()).filter(Boolean) as string[]
    ),
  ];
  if (memos.length === 0) return "—";
  return memos.join("; ");
}

/** Comma-separated case numbers for list subtitles. */
export function formatCaseNumberList(caseNos: string[]): string {
  const unique = [...new Set(caseNos.map((n) => n.trim()).filter(Boolean))];
  if (unique.length === 0) return "";
  if (unique.length <= 3) return unique.join(", ");
  return `${unique.slice(0, 2).join(", ")} … +${unique.length - 2}`;
}
