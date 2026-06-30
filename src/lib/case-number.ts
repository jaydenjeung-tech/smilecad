export const CASE_NO_PATTERN = /^SC-\d{6}$/;

export function formatCaseNumber(seq: number): string {
  return `SC-${String(seq).padStart(6, "0")}`;
}
