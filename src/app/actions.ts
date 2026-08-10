"use server";

import { redirect } from "next/navigation";
import { login, destroySession, getSession } from "@/lib/auth";
import {
  createOrder,
  deleteOrder,
  getOrders,
  getOrderById,
  markLineStlUploaded,
  reserveCaseNumbers,
  updateLineStatus,
  updateOrderStatus,
} from "@/lib/db";
import type { CreateOrderInput, OrderStatus } from "@/lib/types";
import { canCreateOrders, canManageProduction } from "@/lib/permissions";
import { getOrderDisplayTitle } from "@/lib/order-display";
import { getCompletionDate } from "@/lib/due-date";
import { createClient } from "@/lib/supabase/server";
import { STL_BUCKET, stlStoragePath } from "@/lib/supabase/database";

export async function reserveCaseNumbersAction(count: number) {
  const session = await getSession();
  if (!session || !canCreateOrders(session.role)) {
    return { error: "Unauthorized" };
  }
  if (count < 1 || count > 30) {
    return { error: "Invalid count" };
  }

  try {
    const caseNumbers = await reserveCaseNumbers(count);
    return { caseNumbers };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to generate case numbers",
    };
  }
}

export async function loginAction(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");

  const result = await login(email, password);
  if ("error" in result) {
    return { error: result.error };
  }

  redirect("/dashboard");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

export async function getSessionAction() {
  return getSession();
}

export async function fetchOrdersAction() {
  const session = await getSession();
  if (!session) return [];
  return getOrders();
}

export async function fetchOrderAction(id: string) {
  const session = await getSession();
  if (!session) return null;
  return getOrderById(id);
}

export async function createOrderAction(input: CreateOrderInput) {
  const session = await getSession();
  if (!session) return { error: "Unauthorized" };
  if (!canCreateOrders(session.role)) return { error: "Only US lab can create orders" };

  if (!input.lines.length) {
    return { error: "At least one order line is required" };
  }

  for (const line of input.lines) {
    if (!line.receivedDate || !line.caseNo || !line.arch || !line.orderType || !line.scope) {
      return { error: "All required fields must be filled" };
    }
  }

  try {
    const order = await createOrder(input.lines, session);
    return {
      success: true as const,
      orderId: order.id,
      lines: order.lines.map((line) => ({ id: line.id, caseNo: line.caseNo })),
    };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to create order",
    };
  }
}

/** Issue a short-lived signed upload URL so the browser can PUT STL directly to Storage. */
export async function createStlUploadUrlAction(orderId: string, lineId: string) {
  const session = await getSession();
  if (!session) return { error: "Unauthorized" };
  if (!canCreateOrders(session.role)) return { error: "Unauthorized" };

  const order = await getOrderById(orderId);
  if (!order) return { error: "Order not found" };
  if (!order.lines.some((line) => line.id === lineId)) {
    return { error: "Order line not found" };
  }

  const path = stlStoragePath(orderId, lineId);
  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from(STL_BUCKET)
    .createSignedUploadUrl(path, { upsert: true });

  if (error || !data) {
    return { error: error?.message ?? "Failed to create upload URL" };
  }

  return {
    success: true as const,
    path: data.path,
    token: data.token,
  };
}

/** Mark a line's STL as uploaded after a direct client→Storage upload. */
export async function markLineStlUploadedAction(orderId: string, lineId: string) {
  const session = await getSession();
  if (!session) return { error: "Unauthorized" };
  if (!canCreateOrders(session.role)) return { error: "Unauthorized" };

  try {
    await markLineStlUploaded(orderId, lineId);
    return { success: true as const };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to mark STL uploaded",
    };
  }
}

/** Roll back a submitted order (and its storage objects) if STL upload fails. */
export async function abandonOrderAction(orderId: string) {
  const session = await getSession();
  if (!session) return { error: "Unauthorized" };
  if (!canCreateOrders(session.role)) return { error: "Unauthorized" };

  try {
    await deleteOrder(orderId);
    return { success: true as const };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to abandon order",
    };
  }
}

export async function updateLineStatusAction(
  orderId: string,
  lineId: string,
  status: OrderStatus,
  trackingNumber?: string
) {
  const session = await getSession();
  if (!session || !canManageProduction(session.role)) {
    return { error: "Unauthorized" };
  }

  try {
    const order = await updateLineStatus(orderId, lineId, status, trackingNumber);
    if (!order) return { error: "Order not found" };
    return { success: true, order };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to update status",
    };
  }
}

export async function updateOrderStatusAction(orderId: string, status: OrderStatus) {
  const session = await getSession();
  if (!session || !canManageProduction(session.role)) {
    return { error: "Unauthorized" };
  }

  try {
    const order = await updateOrderStatus(orderId, status);
    if (!order) return { error: "Order not found" };
    return { success: true, order };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to update status",
    };
  }
}

export async function exportOrderCsvAction(orderId: string) {
  const session = await getSession();
  if (!session) return { error: "Unauthorized" };

  const order = await getOrderById(orderId);
  if (!order) return { error: "Order not found" };

  const headers = [
    "No.",
    "Product",
    "Qty",
    "Thickness",
    "Date",
    "Due Date",
    "Case No.",
    "Arch",
    "Type",
    "Scope",
    "STL Filename",
    "Memo",
    "Status",
  ];

  const rows = order.lines.map((line) => [
    line.lineNo,
    line.product,
    line.quantity,
    line.thickness,
    line.receivedDate,
    getCompletionDate(line.receivedDate),
    line.caseNo,
    line.arch === "upper" ? "Upper" : "Lower",
    line.orderType,
    line.scope,
    line.stlFilename,
    line.memo ?? "",
    line.status,
  ]);

  const csv = [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\n");

  return { csv, filename: `${getOrderDisplayTitle(order)}.csv` };
}

export async function exportAllOrdersCsvAction() {
  const session = await getSession();
  if (!session) return { error: "Unauthorized" };

  const orders = await getOrders();
  const headers = [
    "Batch / 케이스",
    "Line No.",
    "Product",
    "Qty",
    "Thickness",
    "Date",
    "Due Date",
    "Case No.",
    "Arch",
    "Type",
    "Scope",
    "STL Filename",
    "Memo",
    "Status",
    "Organization",
    "Created At",
  ];

  const rows: (string | number)[][] = [];
  for (const order of orders) {
    for (const line of order.lines) {
      rows.push([
        getOrderDisplayTitle(order),
        line.lineNo,
        line.product,
        line.quantity,
        line.thickness,
        line.receivedDate,
        getCompletionDate(line.receivedDate),
        line.caseNo,
        line.arch === "upper" ? "Upper" : "Lower",
        line.orderType,
        line.scope,
        line.stlFilename,
        line.memo ?? "",
        line.status,
        order.organization,
        order.createdAt,
      ]);
    }
  }

  const csv = [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\n");

  return { csv, filename: `smilecad-orders-${new Date().toISOString().slice(0, 10)}.csv` };
}

export async function exportSelectedOrdersCsvAction(orderIds: string[]) {
  const session = await getSession();
  if (!session) return { error: "Unauthorized" };

  const uniqueIds = [...new Set(orderIds.filter(Boolean))];
  if (uniqueIds.length === 0) return { error: "No orders selected" };

  const headers = [
    "Batch / 케이스",
    "Line No.",
    "Product",
    "Qty",
    "Thickness",
    "Date",
    "Due Date",
    "Case No.",
    "Arch",
    "Type",
    "Scope",
    "STL Filename",
    "Memo",
    "Status",
    "Organization",
    "Created At",
  ];

  const orders = (
    await Promise.all(uniqueIds.map((id) => getOrderById(id)))
  ).filter((order): order is NonNullable<typeof order> => order !== null);

  if (orders.length === 0) return { error: "No orders found" };

  const rows: (string | number)[][] = [];

  for (const order of orders) {
    for (const line of order.lines) {
      rows.push([
        getOrderDisplayTitle(order),
        line.lineNo,
        line.product,
        line.quantity,
        line.thickness,
        line.receivedDate,
        getCompletionDate(line.receivedDate),
        line.caseNo,
        line.arch === "upper" ? "Upper" : "Lower",
        line.orderType,
        line.scope,
        line.stlFilename,
        line.memo ?? "",
        line.status,
        order.organization,
        order.createdAt,
      ]);
    }
  }

  const csv = [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const filename =
    orders.length === 1
      ? `${getOrderDisplayTitle(orders[0]!)}.csv`
      : `smilecad-selected-${orders.length}-orders-${new Date().toISOString().slice(0, 10)}.csv`;

  return { csv, filename };
}
