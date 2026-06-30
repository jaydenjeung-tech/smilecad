import type {
  Arch,
  Order,
  OrderLine,
  OrderStatus,
  OrderType,
  Scope,
  SessionUser,
  UserRole,
} from "@/lib/types";

export const STL_BUCKET = "smilecad-stl";

export interface DbProfile {
  id: string;
  email: string;
  name: string;
  organization: string;
  role: UserRole;
  is_active: boolean;
}

export interface DbOrderLine {
  id: string;
  order_id: string;
  line_no: number;
  product: string;
  quantity: number;
  thickness: string;
  received_date: string;
  case_no: string;
  arch: Arch;
  order_type: OrderType;
  scope: Scope;
  stl_filename: string;
  stl_storage_path: string | null;
  stl_uploaded: boolean;
  memo: string | null;
  status: OrderStatus;
  tracking_number: string | null;
  shipped_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbOrder {
  id: string;
  order_number: string;
  organization: string;
  created_by: string | null;
  created_by_name: string;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
  order_lines?: DbOrderLine[];
}

export function mapProfile(profile: DbProfile): SessionUser {
  return {
    id: profile.id,
    email: profile.email,
    name: profile.name,
    organization: profile.organization,
    role: profile.role,
  };
}

export function mapLine(row: DbOrderLine): OrderLine {
  return {
    id: row.id,
    lineNo: row.line_no,
    product: "NT-TAINER",
    quantity: row.quantity as 1 | 2,
    thickness: "0.38mm",
    receivedDate: row.received_date,
    caseNo: row.case_no,
    arch: row.arch,
    orderType: row.order_type,
    scope: row.scope,
    stlFilename: row.stl_filename,
    stlUploaded: row.stl_uploaded,
    memo: row.memo ?? undefined,
    status: row.status,
    trackingNumber: row.tracking_number ?? undefined,
    shippedAt: row.shipped_at ?? undefined,
  };
}

export function mapOrder(row: DbOrder): Order {
  const lines = (row.order_lines ?? [])
    .map(mapLine)
    .sort((a, b) => a.lineNo - b.lineNo);

  return {
    id: row.id,
    orderNumber: row.order_number,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    createdBy: row.created_by_name,
    organization: row.organization,
    lines,
    status: row.status,
  };
}

export function stlStoragePath(orderId: string, lineId: string) {
  return `${orderId}/${lineId}.stl`;
}
