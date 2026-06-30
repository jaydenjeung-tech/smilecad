"use client";

import { exportAllOrdersCsvAction } from "@/app/actions";

export function ExportAllButton() {
  async function handleExport() {
    const result = await exportAllOrdersCsvAction();
    if (result && "csv" in result && result.csv) {
      const blob = new Blob(["\uFEFF" + result.csv], {
        type: "text/csv;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = result.filename ?? "orders.csv";
      a.click();
      URL.revokeObjectURL(url);
    }
  }

  return (
    <button
      onClick={handleExport}
      className="rounded-md border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
    >
      Export All CSV
    </button>
  );
}
