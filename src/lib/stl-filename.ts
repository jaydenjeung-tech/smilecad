import type { Arch, OrderType } from "./types";

const ARCH_CODES: Record<Arch, string> = {
  upper: "U",
  lower: "L",
};

const TYPE_CODES: Record<OrderType, string> = {
  normal: "N",
  sample: "S",
  remake: "R",
};

export function generateStlFilename(
  receivedDate: string,
  caseNo: string,
  arch: Arch,
  orderType: OrderType
): string {
  if (!receivedDate || !caseNo || !arch || !orderType) return "";

  const date = new Date(receivedDate);
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const dateCode = `${yy}${mm}${dd}`;

  const sanitizedCaseNo = caseNo.trim().replace(/\s+/g, "");
  const archCode = ARCH_CODES[arch];
  const typeCode = TYPE_CODES[orderType];

  return `IDOC_${dateCode}_${sanitizedCaseNo}_NT_${archCode}_${typeCode}.stl`;
}
