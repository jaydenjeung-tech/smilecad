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
import type { CreateOrderInput, OrderLineInput, OrderStatus } from "@/lib/types";
import {
  isValidStlFile,
  MAX_STL_SIZE_BYTES,
  uploadStlFile,
} from "@/lib/stl-storage";
import { canCreateOrders, canManageProduction } from "@/lib/permissions";
import { getOrderDisplayTitle } from "@/lib/order-display";
import { getCompletionDate } from "@/lib/due-date";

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
    return { success: true, orderId: order.id };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to create order",
    };
  }
}

export async function createOrderWithStlAction(formData: FormData) {
  const session = await getSession();
  if (!session) return { error: "Unauthorized" };
  if (!canCreateOrders(session.role)) return { error: "Only US lab can create orders" };

  const linesRaw = formData.get("lines");
  if (typeof linesRaw !== "string") {
    return { error: "Invalid order data" };
  }

  let lines: OrderLineInput[];
  try {
    lines = JSON.parse(linesRaw) as OrderLineInput[];
  } catch {
    return { error: "Invalid order data" };
  }

  if (!lines.length) {
    return { error: "At least one order line is required" };
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.receivedDate || !line.caseNo || !line.arch || !line.orderType || !line.scope) {
      return { error: `Line ${i + 1}: all required fields must be filled` };
    }

    const file = formData.get(`stl-${i}`);
    if (!(file instanceof File) || file.size === 0) {
      return { error: `Line ${i + 1}: STL file is required` };
    }
    if (!isValidStlFile(file)) {
      return { error: `Line ${i + 1}: only .stl files are allowed` };
    }
    if (file.size > MAX_STL_SIZE_BYTES) {
      return { error: `Line ${i + 1}: STL file exceeds 50MB limit` };
    }
  }

  let order;
  try {
    order = await createOrder(lines, session);
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to create order",
    };
  }

  try {
    for (let i = 0; i < order.lines.length; i++) {
      const file = formData.get(`stl-${i}`) as File;
      const line = order.lines[i];
      try {
        await uploadStlFile(order.id, line.id, file);
        await markLineStlUploaded(order.id, line.id);
      } catch (uploadErr) {
        throw new Error(
          `STL upload failed for line ${i + 1} (${line.caseNo}): ${
            uploadErr instanceof Error ? uploadErr.message : "Unknown error"
          }`
        );
      }
    }
  } catch (err) {
    try {
      await deleteOrder(order.id);
    } catch {
      // Best-effort rollback; surface the original STL error below.
    }
    return {
      error:
        err instanceof Error
          ? err.message
          : "Failed to save STL files. Please try again.",
    };
  }

  return { success: true, orderId: order.id };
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
