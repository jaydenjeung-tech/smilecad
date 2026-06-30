import type { ReactNode } from "react";
import type { Order, OrderLine } from "@/lib/types";
import { STATUS_CONFIG } from "@/lib/constants";
import { getOrderDisplayTitle } from "@/lib/order-display";
import {
  archWorkOrderLabel,
  formatPrintDate,
  formatPrintDateTime,
  orderTypeLabel,
} from "@/lib/work-order";
import { formatCompletionDate } from "@/lib/due-date";

export type WorkOrderPrintItem = {
  order: Order;
  line: OrderLine;
};

function WorkOrderField({
  labelKo,
  labelEn,
  value,
  highlight = false,
}: {
  labelKo: string;
  labelEn: string;
  value: ReactNode;
  highlight?: boolean;
}) {
  return (
    <div
      className={`work-order-field flex border-b print:min-h-0 ${
        highlight
          ? "work-order-field-highlight border-amber-400 bg-amber-50 ring-1 ring-inset ring-amber-300 print:border-amber-500 print:bg-amber-50 print:ring-amber-400"
          : "border-slate-300"
      }`}
    >
      <div
        className={`w-[38%] shrink-0 px-2 py-2 text-left text-xs font-semibold print:px-1.5 print:py-0.5 print:text-[10px] ${
          highlight
            ? "bg-amber-100 text-amber-950 print:bg-amber-100 print:text-amber-950"
            : "bg-slate-100 text-slate-700"
        }`}
      >
        {labelKo}
        <span
          className={`mt-0.5 block font-normal print:mt-0 print:inline print:before:content-['_/'] ${
            highlight ? "text-amber-800" : "text-slate-500"
          }`}
        >
          {labelEn}
        </span>
      </div>
      <div
        className={`min-w-0 flex-1 px-2 py-2 print:px-1.5 print:py-0.5 ${
          highlight
            ? "bg-amber-50 text-base font-bold text-slate-900 print:bg-amber-50 print:text-sm print:font-bold"
            : "text-sm font-medium text-slate-900 print:text-xs"
        }`}
      >
        {value}
      </div>
    </div>
  );
}

function WorkOrderCase({
  order,
  line,
  showBatchTitle,
}: WorkOrderPrintItem & { showBatchTitle: boolean }) {
  const status = STATUS_CONFIG[line.status];

  return (
    <article className="work-order-case flex flex-col border-2 border-slate-800 bg-white p-5 print:box-border print:h-[281mm] print:max-h-[281mm] print:overflow-hidden print:p-3">
      <header className="shrink-0 border-b-2 border-slate-800 pb-3 print:mb-0 print:pb-2">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-700 print:text-[10px]">
              SmileCAD Korea
            </p>
            <h1 className="mt-0.5 text-xl font-bold text-slate-900 print:text-base">
              NT-TAINER 작업지시서
            </h1>
            <p className="text-xs text-slate-600 print:text-[10px]">Work Order Sheet</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-slate-500 print:text-[9px]">Case No. / 구분번호</p>
            <p className="text-xl font-bold tracking-tight text-slate-900 print:text-lg">
              {line.caseNo}
            </p>
          </div>
        </div>
        {showBatchTitle && (
          <p className="mt-2 text-[10px] text-slate-500 print:mt-1 print:text-[9px]">
            Batch / 묶음: {getOrderDisplayTitle(order)} · Line {line.lineNo} of{" "}
            {order.lines.length}
          </p>
        )}
      </header>

      <div className="min-h-0 flex-1 print:flex print:flex-col print:justify-between">
        <div>
          <div className="mt-4 grid grid-cols-1 border border-slate-300 sm:grid-cols-2 print:mt-2 print:grid-cols-2">
            <WorkOrderField
              labelKo="접수일"
              labelEn="Received Date"
              value={formatPrintDate(line.receivedDate)}
            />
            <WorkOrderField
              labelKo="완료일"
              labelEn="Due Date (R+3)"
              value={formatCompletionDate(line.receivedDate)}
              highlight
            />
            <WorkOrderField
              labelKo="조직"
              labelEn="Organization"
              value={order.organization}
            />
            <WorkOrderField
              labelKo="접수자"
              labelEn="Submitted by"
              value={order.createdBy}
            />
            <WorkOrderField labelKo="제품" labelEn="Product" value={line.product} highlight />
            <WorkOrderField labelKo="두께" labelEn="Thickness" value={line.thickness} highlight />
            <WorkOrderField
              labelKo="악궁"
              labelEn="Arch"
              value={archWorkOrderLabel(line.arch)}
              highlight
            />
            <WorkOrderField
              labelKo="오더타입"
              labelEn="Type"
              value={orderTypeLabel(line.orderType)}
            />
            <WorkOrderField labelKo="적용범위" labelEn="Scope" value={line.scope} highlight />
            <WorkOrderField labelKo="수량" labelEn="Qty" value={line.quantity} />
            <WorkOrderField
              labelKo="상태"
              labelEn="Status"
              value={`${status.labelKo} / ${status.label}`}
            />
          </div>

          <div className="mt-3 rounded-md border-2 border-dashed border-slate-400 bg-slate-50 p-3 print:mt-2 print:p-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-600 print:text-[9px]">
              STL Filename / STL 파일명
            </p>
            <p className="mt-1 break-all font-mono text-xs font-medium text-teal-800 print:mt-0.5 print:text-[10px]">
              {line.stlFilename}
            </p>
            <p className="mt-1 text-[10px] text-slate-500 print:mt-0.5 print:text-[9px]">
              {line.stlUploaded
                ? "STL uploaded — download from portal before production"
                : "STL not uploaded yet"}
            </p>
          </div>

          {line.memo ? (
            <div className="mt-2 rounded-md border border-amber-300 bg-amber-50 p-2 print:mt-1.5 print:p-1.5">
              <p className="text-[10px] font-semibold text-amber-900 print:text-[9px]">
                메모 / Memo
              </p>
              <p className="mt-0.5 line-clamp-4 text-xs text-amber-950 print:text-[10px]">
                {line.memo}
              </p>
            </div>
          ) : null}
        </div>

        <footer className="mt-4 grid shrink-0 grid-cols-2 gap-4 border-t border-slate-300 pt-3 text-xs text-slate-600 print:mt-auto print:gap-3 print:pt-2 print:text-[10px]">
          <div>
            <p className="font-semibold text-slate-700">작업 확인 / Production check</p>
            <div className="mt-3 border-b border-slate-400 print:mt-2" />
            <p className="mt-0.5 print:text-[9px]">Signature / 서명</p>
          </div>
          <div>
            <p className="font-semibold text-slate-700">출력일시 / Printed</p>
            <p className="mt-0.5">{formatPrintDateTime()}</p>
            <p className="mt-1 text-[9px] leading-snug text-slate-500 print:mt-0.5">
              No patient or clinic PII on this sheet. 환자·치과 개인정보 미포함.
            </p>
          </div>
        </footer>
      </div>
    </article>
  );
}

export function WorkOrderPrintStack({ items }: { items: WorkOrderPrintItem[] }) {
  return (
    <div className="work-order-print mx-auto max-w-[210mm] space-y-8 bg-white text-slate-900 print:max-w-none print:space-y-0">
      {items.map(({ order, line }) => (
        <WorkOrderCase
          key={`${order.id}-${line.id}`}
          order={order}
          line={line}
          showBatchTitle={order.lines.length > 1}
        />
      ))}
    </div>
  );
}

export function WorkOrderSheet({
  order,
  lines,
}: {
  order: Order;
  lines: OrderLine[];
}) {
  const items = lines.map((line) => ({ order, line }));
  return <WorkOrderPrintStack items={items} />;
}

export function flattenOrdersToPrintItems(orders: Order[]): WorkOrderPrintItem[] {
  return orders.flatMap((order) =>
    order.lines.map((line) => ({ order, line }))
  );
}
