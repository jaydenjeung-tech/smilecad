export const COMPLETION_WORKING_DAYS = 3;

function parseLocalDate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Add working days (Mon–Fri) after the received date (received day is day 0). */
export function addWorkingDays(
  receivedDate: string,
  workingDays: number
): string {
  const date = parseLocalDate(receivedDate);
  let added = 0;

  while (added < workingDays) {
    date.setDate(date.getDate() + 1);
    const weekday = date.getDay();
    if (weekday !== 0 && weekday !== 6) {
      added += 1;
    }
  }

  return formatIsoDate(date);
}

export function getCompletionDate(receivedDate: string): string {
  if (!receivedDate) return "";
  return addWorkingDays(receivedDate, COMPLETION_WORKING_DAYS);
}

export function formatDueDateIso(isoDate: string): string {
  if (!isoDate) return "";
  return new Date(`${isoDate}T12:00:00`).toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export function getOrderDueDateRange(order: {
  lines: { receivedDate: string }[];
}): string[] {
  return [
    ...new Set(
      order.lines.map((line) => getCompletionDate(line.receivedDate)).filter(Boolean)
    ),
  ].sort();
}

export function formatOrderDueDate(order: {
  lines: { receivedDate: string }[];
}): string {
  const dueDates = getOrderDueDateRange(order);
  if (dueDates.length === 0) return "—";
  if (dueDates.length === 1) return formatDueDateIso(dueDates[0]);
  return `${formatDueDateIso(dueDates[0])} ~ ${formatDueDateIso(dueDates[dueDates.length - 1])}`;
}

export function getOrderDueDateTimestamp(order: {
  lines: { receivedDate: string }[];
}): number {
  const dueDates = getOrderDueDateRange(order);
  if (dueDates.length === 0) return 0;
  const latest = dueDates[dueDates.length - 1];
  const [year, month, day] = latest.split("-").map(Number);
  return new Date(year, month - 1, day).getTime();
}

export function formatCompletionDate(receivedDate: string): string {
  const completion = getCompletionDate(receivedDate);
  if (!completion) return "";
  return new Date(`${completion}T12:00:00`).toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  });
}
