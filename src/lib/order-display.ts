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

/** Comma-separated case numbers for list subtitles. */
export function formatCaseNumberList(caseNos: string[]): string {
  const unique = [...new Set(caseNos.map((n) => n.trim()).filter(Boolean))];
  if (unique.length === 0) return "";
  if (unique.length <= 3) return unique.join(", ");
  return `${unique.slice(0, 2).join(", ")} … +${unique.length - 2}`;
}
