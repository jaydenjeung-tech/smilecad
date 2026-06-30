import type { Order, OrderLineInput, OrderStatus } from "./types";
import { PRODUCT, THICKNESS } from "./constants";
import { formatOrderNumberFromCases } from "./order-display";
import { generateStlFilename } from "./stl-filename";
import {
  mapLine,
  mapOrder,
  stlStoragePath,
  type DbOrder,
  type DbOrderLine,
} from "./supabase/database";
import { createClient, smilecadDb } from "./supabase/server";

const ORDER_SELECT = `
  id,
  order_number,
  organization,
  created_by,
  created_by_name,
  status,
  created_at,
  updated_at,
  order_lines (
    id,
    order_id,
    line_no,
    product,
    quantity,
    thickness,
    received_date,
    case_no,
    arch,
    order_type,
    scope,
    stl_filename,
    stl_storage_path,
    stl_uploaded,
    memo,
    status,
    tracking_number,
    shipped_at,
    created_at,
    updated_at
  )
`;

export async function getOrders(): Promise<Order[]> {
  const supabase = await createClient();
  const { data, error } = await smilecadDb(supabase)
    .from("orders")
    .select(ORDER_SELECT)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return ((data ?? []) as DbOrder[]).map(mapOrder);
}

export async function getOrderById(id: string): Promise<Order | null> {
  const supabase = await createClient();
  const { data, error } = await smilecadDb(supabase)
    .from("orders")
    .select(ORDER_SELECT)
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;
  return mapOrder(data as DbOrder);
}

export async function reserveCaseNumbers(count: number): Promise<string[]> {
  const supabase = await createClient();
  const { data, error } = await smilecadDb(supabase).rpc("generate_case_numbers", {
    p_count: count,
  });

  if (error) throw new Error(error.message);
  return (data as string[]) ?? [];
}

export async function createOrder(
  lines: OrderLineInput[],
  user: { id: string; name: string; organization: string }
): Promise<Order> {
  const supabase = await createClient();
  const db = smilecadDb(supabase);

  const resolvedLines = await Promise.all(
    lines.map(async (line) => {
      if (line.caseNo.trim()) return line;
      const [caseNo] = await reserveCaseNumbers(1);
      return { ...line, caseNo };
    })
  );

  const orderNumber = formatOrderNumberFromCases(
    resolvedLines.map((line) => line.caseNo)
  );

  const { data: orderRow, error: orderError } = await db
    .from("orders")
    .insert({
      order_number: orderNumber,
      organization: user.organization,
      created_by: user.id,
      created_by_name: user.name,
      status: "submitted",
    })
    .select(
      "id, order_number, organization, created_by, created_by_name, status, created_at, updated_at"
    )
    .single();

  if (orderError || !orderRow) {
    throw new Error(orderError?.message ?? "Failed to create order");
  }

  const linePayload = resolvedLines.map((line, index) => ({
    order_id: orderRow.id,
    line_no: index + 1,
    product: PRODUCT,
    quantity: line.quantity,
    thickness: THICKNESS,
    received_date: line.receivedDate,
    case_no: line.caseNo.trim(),
    arch: line.arch,
    order_type: line.orderType,
    scope: line.scope,
    stl_filename: generateStlFilename(
      line.receivedDate,
      line.caseNo,
      line.arch,
      line.orderType
    ),
    memo: line.memo?.trim() || null,
    status: "submitted" as OrderStatus,
  }));

  const { data: lineRows, error: linesError } = await db
    .from("order_lines")
    .insert(linePayload)
    .select(
      "id, order_id, line_no, product, quantity, thickness, received_date, case_no, arch, order_type, scope, stl_filename, stl_storage_path, stl_uploaded, memo, status, tracking_number, shipped_at, created_at, updated_at"
    );

  if (linesError || !lineRows) {
    await deleteOrder(orderRow.id);
    throw new Error(linesError?.message ?? "Failed to create order lines");
  }

  for (const line of lineRows as DbOrderLine[]) {
    const path = stlStoragePath(orderRow.id, line.id);
    const { error: pathError } = await db
      .from("order_lines")
      .update({ stl_storage_path: path })
      .eq("id", line.id);

    if (pathError) {
      await deleteOrder(orderRow.id);
      throw new Error(pathError.message);
    }
    line.stl_storage_path = path;
  }

  return mapOrder({
    ...(orderRow as DbOrder),
    order_lines: lineRows as DbOrderLine[],
  });
}

export async function deleteOrder(orderId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await smilecadDb(supabase).rpc("abandon_order", {
    p_order_id: orderId,
  });

  if (error) throw new Error(error.message);
}

export async function markLineStlUploaded(
  orderId: string,
  lineId: string
): Promise<void> {
  const supabase = await createClient();
  const { error } = await smilecadDb(supabase).rpc("mark_line_stl_uploaded", {
    p_order_id: orderId,
    p_line_id: lineId,
    p_storage_path: stlStoragePath(orderId, lineId),
  });

  if (error) throw new Error(error.message);
}

export async function updateLineStatus(
  orderId: string,
  lineId: string,
  status: OrderStatus,
  trackingNumber?: string
): Promise<Order | null> {
  const supabase = await createClient();
  const db = smilecadDb(supabase);

  const payload: Record<string, unknown> = { status };
  if (trackingNumber !== undefined) {
    payload.tracking_number = trackingNumber || null;
  }
  if (status === "shipped") {
    payload.shipped_at = new Date().toISOString();
  }

  const { error } = await db
    .from("order_lines")
    .update(payload)
    .eq("id", lineId)
    .eq("order_id", orderId);

  if (error) throw new Error(error.message);
  return getOrderById(orderId);
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus
): Promise<Order | null> {
  const supabase = await createClient();
  const db = smilecadDb(supabase);

  const order = await getOrderById(orderId);
  if (!order) return null;

  for (const line of order.lines) {
    if (line.status === "cancelled") continue;

    const payload: Record<string, unknown> = { status };
    if (status === "shipped" && !line.shippedAt) {
      payload.shipped_at = new Date().toISOString();
    }

    const { error } = await db
      .from("order_lines")
      .update(payload)
      .eq("id", line.id)
      .eq("order_id", orderId);

    if (error) throw new Error(error.message);
  }

  return getOrderById(orderId);
}

export async function getOrderLineById(
  orderId: string,
  lineId: string
): Promise<ReturnType<typeof mapLine> | null> {
  const supabase = await createClient();
  const { data, error } = await smilecadDb(supabase)
    .from("order_lines")
    .select(
      "id, order_id, line_no, product, quantity, thickness, received_date, case_no, arch, order_type, scope, stl_filename, stl_storage_path, stl_uploaded, memo, status, tracking_number, shipped_at, created_at, updated_at"
    )
    .eq("id", lineId)
    .eq("order_id", orderId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;
  return mapLine(data as DbOrderLine);
}
