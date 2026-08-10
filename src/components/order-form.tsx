"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  abandonOrderAction,
  createOrderAction,
  createStlUploadUrlAction,
  markLineStlUploadedAction,
  reserveCaseNumbersAction,
} from "@/app/actions";
import type { OrderType, Scope } from "@/lib/types";
import {
  ARCH_SELECTION_OPTIONS,
  ORDER_TYPE_OPTIONS,
  PRODUCT,
  QUANTITY_OPTIONS,
  SCOPE_OPTIONS,
  THICKNESS,
} from "@/lib/constants";
import {
  emptyFormLine,
  emptyLineStlFiles,
  expandFormLines,
  type ArchSelection,
  type LineStlFiles,
  type OrderFormLine,
  validateFormBeforeSubmit,
} from "@/lib/order-form-utils";
import { formatCompletionDate } from "@/lib/due-date";
import { generateStlFilename } from "@/lib/stl-filename";
import { uploadStlToSignedUrl } from "@/lib/stl-upload-client";
import { FormField, inputClass, selectClass } from "@/components/form-field";
import { StlDropzone } from "@/components/stl-dropzone";
import { PrivacyNotice } from "@/components/ui";

export function OrderForm() {
  const router = useRouter();
  const [lines, setLines] = useState<OrderFormLine[]>([emptyFormLine()]);
  const [stlFiles, setStlFiles] = useState<LineStlFiles[]>([emptyLineStlFiles()]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState("");
  const [caseNumbersLoading, setCaseNumbersLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const result = await reserveCaseNumbersAction(1);
      if (cancelled) return;

      if (result && "caseNumbers" in result && result.caseNumbers?.[0]) {
        setLines([{ ...emptyFormLine(), caseNo: result.caseNumbers[0] }]);
      } else {
        setError(
          (result && "error" in result ? result.error : null) ??
            "Failed to generate case number"
        );
      }
      setCaseNumbersLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  function updateLine(index: number, patch: Partial<OrderFormLine>) {
    setLines((prev) =>
      prev.map((line, i) => (i === index ? { ...line, ...patch } : line))
    );
  }

  function updateStlSlot(
    index: number,
    slot: "upper" | "lower",
    file: File | null
  ) {
    setStlFiles((prev) =>
      prev.map((entry, i) =>
        i === index ? { ...entry, [slot]: file } : entry
      )
    );
  }

  function handleArchChange(index: number, arch: ArchSelection) {
    updateLine(index, { arch });
    setStlFiles((prev) =>
      prev.map((entry, i) => {
        if (i !== index) return entry;
        if (arch === "upper") return { upper: entry.upper, lower: null };
        if (arch === "lower") return { upper: null, lower: entry.lower };
        return entry;
      })
    );
  }

  async function addLine() {
    if (lines.length >= 30) return;

    const result = await reserveCaseNumbersAction(1);
    if (!result || "error" in result) {
      setError(result?.error ?? "Failed to generate case number");
      return;
    }

    const caseNo = result.caseNumbers?.[0];
    if (!caseNo) {
      setError("Failed to generate case number");
      return;
    }

    setLines((prev) => [...prev, { ...emptyFormLine(), caseNo }]);
    setStlFiles((prev) => [...prev, emptyLineStlFiles()]);
  }

  function removeLine(index: number) {
    if (lines.length <= 1) return;
    setLines((prev) => prev.filter((_, i) => i !== index));
    setStlFiles((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitStatus("");

    const validationError = validateFormBeforeSubmit(lines, stlFiles);
    if (validationError || caseNumbersLoading) {
      setError(validationError ?? "Case numbers are still loading");
      return;
    }

    setSubmitting(true);

    const expanded = expandFormLines(lines, stlFiles);

    setSubmitStatus("Creating order…");
    const result = await createOrderAction({
      lines: expanded.map((entry) => entry.line),
    });

    if (!result || "error" in result || !("orderId" in result) || !result.lines) {
      setError(
        (result && "error" in result ? result.error : null) ??
          "Failed to submit order"
      );
      setSubmitting(false);
      setSubmitStatus("");
      return;
    }

    const { orderId, lines: createdLines } = result;

    if (createdLines.length !== expanded.length) {
      await abandonOrderAction(orderId);
      setError("Order line mismatch. Please try again.");
      setSubmitting(false);
      setSubmitStatus("");
      return;
    }

    try {
      for (let i = 0; i < expanded.length; i++) {
        const line = createdLines[i];
        const file = expanded[i].file;
        setSubmitStatus(
          `Uploading STL ${i + 1}/${expanded.length} (${line.caseNo})…`
        );

        const uploadUrl = await createStlUploadUrlAction(orderId, line.id);
        if (!uploadUrl || "error" in uploadUrl || !uploadUrl.token) {
          throw new Error(
            (uploadUrl && "error" in uploadUrl ? uploadUrl.error : null) ??
              "Failed to create upload URL"
          );
        }

        await uploadStlToSignedUrl(uploadUrl.path, uploadUrl.token, file);

        const marked = await markLineStlUploadedAction(orderId, line.id);
        if (marked && "error" in marked) {
          throw new Error(marked.error ?? "Failed to mark STL uploaded");
        }
      }
      router.push(`/orders/${orderId}`);
    } catch (err) {
      await abandonOrderAction(orderId);
      setError(
        err instanceof Error
          ? err.message
          : "Failed to upload STL files. Please try again."
      );
      setSubmitting(false);
      setSubmitStatus("");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <PrivacyNotice />

      <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
        <strong>STL Upload / STL 업로드:</strong> Drag & drop or click to upload{" "}
        <code className="rounded bg-blue-100 px-1">.stl</code> files. Select{" "}
        <strong>Both / 상하</strong> to upload upper and lower scans in one case.
        상하 악궁 선택 시 STL 파일 2개가 필요합니다.
      </div>

      <div className="space-y-4">
        {lines.map((line, index) => {
          const files = stlFiles[index] ?? emptyLineStlFiles();
          const upperStl = generateStlFilename(
            line.receivedDate,
            line.caseNo,
            "upper",
            line.orderType
          );
          const lowerStl = generateStlFilename(
            line.receivedDate,
            line.caseNo,
            "lower",
            line.orderType
          );

          return (
            <div
              key={index}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
            >
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-100 text-xs font-bold text-teal-700">
                    {index + 1}
                  </span>
                  <span className="text-sm font-medium text-slate-800">
                    {PRODUCT}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                    {THICKNESS}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => removeLine(index)}
                  disabled={lines.length <= 1}
                  className="text-xs text-red-500 hover:text-red-700 disabled:opacity-30"
                >
                  Remove
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <FormField label="Date / 접수일" required>
                  <input
                    type="date"
                    required
                    value={line.receivedDate}
                    onChange={(e) =>
                      updateLine(index, { receivedDate: e.target.value })
                    }
                    className={inputClass}
                  />
                </FormField>

                <FormField label="Due Date / 완료일">
                  <input
                    type="text"
                    readOnly
                    value={
                      line.receivedDate
                        ? formatCompletionDate(line.receivedDate)
                        : "—"
                    }
                    className={`${inputClass} cursor-default bg-slate-50 text-slate-700`}
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    접수일 + 3 business days (Mon–Fri)
                  </p>
                </FormField>

                <FormField label="Case No. / 구분번호" required>
                  <input
                    type="text"
                    required
                    readOnly
                    value={
                      caseNumbersLoading && !line.caseNo
                        ? "Generating..."
                        : line.caseNo
                    }
                    className={`${inputClass} cursor-default bg-slate-50 text-slate-700`}
                    title="Auto-generated (SC-######)"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Auto-generated · STL 파일명·제조 구분에 사용
                  </p>
                </FormField>

                <FormField label="Qty / 수량" required>
                  <select
                    value={line.quantity}
                    onChange={(e) =>
                      updateLine(index, {
                        quantity: Number(e.target.value) as 1 | 2,
                      })
                    }
                    className={selectClass}
                  >
                    {QUANTITY_OPTIONS.map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Arch / 악궁" required>
                  <select
                    required
                    value={line.arch}
                    onChange={(e) =>
                      handleArchChange(index, e.target.value as ArchSelection)
                    }
                    className={selectClass}
                  >
                    {ARCH_SELECTION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.labelKo} / {opt.label}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Type / 오더타입" required>
                  <select
                    required
                    value={line.orderType}
                    onChange={(e) =>
                      updateLine(index, {
                        orderType: e.target.value as OrderType,
                      })
                    }
                    className={selectClass}
                  >
                    {ORDER_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.labelKo} / {opt.label}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Scope / 적용범위" required>
                  <select
                    required
                    value={line.scope}
                    onChange={(e) =>
                      updateLine(index, { scope: e.target.value as Scope })
                    }
                    className={selectClass}
                  >
                    {SCOPE_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>

              <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
                <FormField label="STL Filename (auto)">
                  {line.arch === "both" ? (
                    <div className="space-y-2">
                      <code className="block break-all rounded-md bg-slate-100 px-3 py-2 text-xs text-teal-700">
                        Upper: {upperStl || "—"}
                      </code>
                      <code className="block break-all rounded-md bg-slate-100 px-3 py-2 text-xs text-teal-700">
                        Lower: {lowerStl || "—"}
                      </code>
                    </div>
                  ) : (
                    <code className="block break-all rounded-md bg-slate-100 px-3 py-2 text-xs text-teal-700">
                      {generateStlFilename(
                        line.receivedDate,
                        line.caseNo,
                        line.arch,
                        line.orderType
                      ) || "Fill required fields to generate filename"}
                    </code>
                  )}
                </FormField>

                {line.arch === "both" ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <StlDropzone
                      id={`stl-${index}-upper`}
                      label="Upper STL / 상악 *"
                      file={files.upper}
                      onFile={(file) => updateStlSlot(index, "upper", file)}
                    />
                    <StlDropzone
                      id={`stl-${index}-lower`}
                      label="Lower STL / 하악 *"
                      file={files.lower}
                      onFile={(file) => updateStlSlot(index, "lower", file)}
                    />
                  </div>
                ) : line.arch === "upper" ? (
                  <StlDropzone
                    id={`stl-${index}-upper`}
                    label="STL File / STL 업로드 *"
                    file={files.upper}
                    onFile={(file) => updateStlSlot(index, "upper", file)}
                  />
                ) : (
                  <StlDropzone
                    id={`stl-${index}-lower`}
                    label="STL File / STL 업로드 *"
                    file={files.lower}
                    onFile={(file) => updateStlSlot(index, "lower", file)}
                  />
                )}

                <FormField label="Memo / 메모 (optional)">
                  <input
                    type="text"
                    placeholder="Short manufacturing note only"
                    value={line.memo ?? ""}
                    onChange={(e) => updateLine(index, { memo: e.target.value })}
                    className={inputClass}
                  />
                </FormField>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={addLine}
          disabled={lines.length >= 30}
          className="rounded-md border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          + Add Case ({lines.length}/30)
        </button>
        <div className="flex flex-wrap items-center justify-end gap-3">
          {error && <p className="text-sm text-red-600">{error}</p>}
          {!error && submitStatus && (
            <p className="text-sm text-slate-600">{submitStatus}</p>
          )}
          <button
            type="submit"
            disabled={submitting || caseNumbersLoading}
            className="rounded-md bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
          >
            {submitting ? "Uploading…" : "Submit Order / 주문 제출"}
          </button>
        </div>
      </div>
    </form>
  );
}
