export type UserRole = "us_lab" | "smilecad" | "admin";

export type Arch = "upper" | "lower";
export type OrderType = "normal" | "sample" | "remake";
export type Scope = "2T" | "3T" | "4T" | "5T" | "6T" | "7T" | "8T";

export type OrderStatus =
  | "submitted"
  | "confirmed"
  | "in_production"
  | "shipped"
  | "delivered"
  | "cancelled";

export interface User {
  id: string;
  email: string;
  password: string;
  role: UserRole;
  name: string;
  organization: string;
}

export interface OrderLine {
  id: string;
  lineNo: number;
  product: "NT-TAINER";
  quantity: 1 | 2;
  thickness: "0.38mm";
  receivedDate: string;
  caseNo: string;
  arch: Arch;
  orderType: OrderType;
  scope: Scope;
  stlFilename: string;
  stlUploaded?: boolean;
  memo?: string;
  status: OrderStatus;
  trackingNumber?: string;
  shippedAt?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  organization: string;
  lines: OrderLine[];
  status: OrderStatus;
}

export interface SessionUser {
  id: string;
  email: string;
  role: UserRole;
  name: string;
  organization: string;
}

export interface OrderLineInput {
  quantity: 1 | 2;
  receivedDate: string;
  caseNo: string;
  arch: Arch;
  orderType: OrderType;
  scope: Scope;
  memo?: string;
}

export interface CreateOrderInput {
  lines: OrderLineInput[];
}
