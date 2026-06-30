import type { Arch, OrderStatus, OrderType, Scope } from "./types";

export const PRODUCT = "NT-TAINER" as const;
export const THICKNESS = "0.38mm" as const;

export const ARCH_OPTIONS: { value: Arch; label: string; labelKo: string }[] = [
  { value: "upper", label: "Upper", labelKo: "상" },
  { value: "lower", label: "Lower", labelKo: "하" },
];

export const ARCH_SELECTION_OPTIONS: {
  value: Arch | "both";
  label: string;
  labelKo: string;
}[] = [
  { value: "upper", label: "Upper", labelKo: "상" },
  { value: "lower", label: "Lower", labelKo: "하" },
  { value: "both", label: "Both", labelKo: "상하" },
];

export const ORDER_TYPE_OPTIONS: {
  value: OrderType;
  label: string;
  labelKo: string;
  code: string;
}[] = [
  { value: "normal", label: "Normal", labelKo: "일반", code: "N" },
  { value: "sample", label: "Sample", labelKo: "샘플", code: "S" },
  { value: "remake", label: "Remake", labelKo: "리메이크", code: "R" },
];

export const SCOPE_OPTIONS: Scope[] = ["2T", "3T", "4T", "5T", "6T", "7T", "8T"];

export const QUANTITY_OPTIONS = [1, 2] as const;

export const STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; labelKo: string; color: string }
> = {
  submitted: {
    label: "Submitted",
    labelKo: "접수",
    color: "bg-blue-100 text-blue-800",
  },
  confirmed: {
    label: "Confirmed",
    labelKo: "확인",
    color: "bg-indigo-100 text-indigo-800",
  },
  in_production: {
    label: "In Production",
    labelKo: "제작중",
    color: "bg-amber-100 text-amber-800",
  },
  shipped: {
    label: "Shipped",
    labelKo: "배송중",
    color: "bg-purple-100 text-purple-800",
  },
  delivered: {
    label: "Delivered",
    labelKo: "배송완료",
    color: "bg-green-100 text-green-800",
  },
  cancelled: {
    label: "Cancelled",
    labelKo: "취소",
    color: "bg-gray-100 text-gray-600",
  },
};

export const SMILECAD_TRANSITIONS: OrderStatus[] = [
  "confirmed",
  "in_production",
  "shipped",
  "delivered",
];
