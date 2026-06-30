"use client";

import { useEffect } from "react";

export function PrintToolbar() {
  useEffect(() => {
    const timer = window.setTimeout(() => window.print(), 400);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="print-toolbar fixed bottom-4 right-4 z-50 flex gap-2 print:hidden">
      <button
        type="button"
        onClick={() => window.print()}
        className="rounded-md bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-lg hover:bg-teal-700"
      >
        Print / 인쇄
      </button>
      <button
        type="button"
        onClick={() => window.close()}
        className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-lg hover:bg-slate-50"
      >
        Close / 닫기
      </button>
    </div>
  );
}
