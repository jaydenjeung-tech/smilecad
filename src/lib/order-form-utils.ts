import type { Arch, OrderLineInput, OrderType } from "./types";

export type ArchSelection = Arch | "both";

export interface OrderFormLine
  extends Omit<OrderLineInput, "arch"> {
  arch: ArchSelection;
}

export interface LineStlFiles {
  upper: File | null;
  lower: File | null;
}

export interface ExpandedOrderEntry {
  line: OrderLineInput;
  file: File;
  formIndex: number;
  label: string;
}

export function emptyFormLine(): OrderFormLine {
  return {
    quantity: 1,
    receivedDate: new Date().toISOString().slice(0, 10),
    caseNo: "",
    arch: "upper",
    orderType: "normal",
    scope: "6T",
    memo: "",
  };
}

export function emptyLineStlFiles(): LineStlFiles {
  return { upper: null, lower: null };
}

export function expandFormLines(
  lines: OrderFormLine[],
  stlFiles: LineStlFiles[]
): ExpandedOrderEntry[] {
  const expanded: ExpandedOrderEntry[] = [];

  lines.forEach((formLine, formIndex) => {
    const files = stlFiles[formIndex] ?? emptyLineStlFiles();
    const base = {
      quantity: formLine.quantity,
      receivedDate: formLine.receivedDate,
      caseNo: formLine.caseNo,
      orderType: formLine.orderType,
      scope: formLine.scope,
      memo: formLine.memo,
    };

    if (formLine.arch === "both") {
      expanded.push({
        formIndex,
        label: "Upper / 상",
        line: { ...base, arch: "upper" },
        file: files.upper!,
      });
      expanded.push({
        formIndex,
        label: "Lower / 하",
        line: { ...base, arch: "lower" },
        file: files.lower!,
      });
      return;
    }

    const file = formLine.arch === "upper" ? files.upper : files.lower;
    expanded.push({
      formIndex,
      label: formLine.arch === "upper" ? "Upper / 상" : "Lower / 하",
      line: { ...base, arch: formLine.arch },
      file: file!,
    });
  });

  return expanded;
}

export function validateFormBeforeSubmit(
  lines: OrderFormLine[],
  stlFiles: LineStlFiles[]
): string | null {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const files = stlFiles[i] ?? emptyLineStlFiles();

    if (!line.receivedDate || !line.caseNo || !line.arch || !line.orderType || !line.scope) {
      return `Case ${i + 1}: all required fields must be filled`;
    }

    if (line.arch === "both") {
      if (!files.upper) return `Case ${i + 1}: Upper STL file is required`;
      if (!files.lower) return `Case ${i + 1}: Lower STL file is required`;
    } else if (line.arch === "upper" && !files.upper) {
      return `Case ${i + 1}: Upper STL file is required`;
    } else if (line.arch === "lower" && !files.lower) {
      return `Case ${i + 1}: Lower STL file is required`;
    }

    const toCheck =
      line.arch === "both"
        ? [files.upper, files.lower]
        : [line.arch === "upper" ? files.upper : files.lower];

    for (const file of toCheck) {
      if (!file) continue;
      if (!file.name.toLowerCase().endsWith(".stl")) {
        return `Case ${i + 1}: only .stl files are allowed`;
      }
      if (file.size === 0) {
        return `Case ${i + 1}: STL file is empty`;
      }
      if (file.size > 50 * 1024 * 1024) {
        return `Case ${i + 1}: STL file exceeds 50MB limit`;
      }
    }
  }

  return null;
}

export function archLabel(arch: Arch | ArchSelection): string {
  if (arch === "both") return "Both / 상하";
  if (arch === "upper") return "Upper / 상";
  return "Lower / 하";
}
