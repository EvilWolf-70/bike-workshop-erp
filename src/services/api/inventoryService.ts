import type { InventoryItem, InventoryItemInput } from "../../types/inventory";
import { mapInventoryRow } from "../../lib/mappers";
import { makeId, supabase, throwIfSupabaseError, todayISO } from "../../lib/supabase";
import type { InventoryItemRow } from "../../types/database";

export const CATEGORIES = ["Engine", "Brakes", "Electrical", "Body", "Consumables", "Tyres", "Other"];

export async function fetchInventoryItems(): Promise<InventoryItem[]> {
  const { data, error } = await supabase.from("inventory_items").select("*");
  throwIfSupabaseError(error);

  return ((data ?? []) as InventoryItemRow[]).map(mapInventoryRow).sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchLowStockItems(): Promise<InventoryItem[]> {
  const all = await fetchInventoryItems();
  return all.filter((i) => i.quantity <= i.lowStockLevel);
}

export async function createInventoryItem(input: InventoryItemInput): Promise<InventoryItem> {
  if (!input.name.trim()) throw new Error("Item name is required.");
  if (input.sellingPrice < input.purchasePrice) {
    throw new Error("Selling price is lower than purchase price — double check before saving.");
  }

  const { data: existing, error: listError } = await supabase.from("inventory_items").select("name");
  throwIfSupabaseError(listError);
  if ((existing ?? []).some((i) => i.name.toLowerCase() === input.name.trim().toLowerCase())) {
    throw new Error("An item with this name already exists.");
  }

  const row = {
    id: makeId("i"),
    name: input.name.trim(),
    category: input.category,
    quantity: Math.max(0, input.quantity || 0),
    purchase_price: Math.max(0, input.purchasePrice || 0),
    selling_price: Math.max(0, input.sellingPrice || 0),
    low_stock_level: Math.max(0, input.lowStockLevel || 0),
    updated_at: todayISO(),
  };

  const { data, error } = await supabase.from("inventory_items").insert(row).select("*").single();
  throwIfSupabaseError(error);
  return mapInventoryRow(data as InventoryItemRow);
}

export async function updateInventoryItem(id: string, input: InventoryItemInput): Promise<InventoryItem> {
  if (!input.name.trim()) throw new Error("Item name is required.");
  if (input.sellingPrice < input.purchasePrice) {
    throw new Error("Selling price is lower than purchase price — double check before saving.");
  }

  const { data: allItems, error: listError } = await supabase.from("inventory_items").select("id, name");
  throwIfSupabaseError(listError);
  if ((allItems ?? []).some((i) => i.id !== id && i.name.toLowerCase() === input.name.trim().toLowerCase())) {
    throw new Error("An item with this name already exists.");
  }

  const { data: existing, error: existingError } = await supabase.from("inventory_items").select("id").eq("id", id).maybeSingle();
  throwIfSupabaseError(existingError);
  if (!existing) throw new Error("Item not found. It may have been deleted.");

  const { data, error } = await supabase
    .from("inventory_items")
    .update({
      name: input.name.trim(),
      category: input.category,
      quantity: Math.max(0, input.quantity || 0),
      purchase_price: Math.max(0, input.purchasePrice || 0),
      selling_price: Math.max(0, input.sellingPrice || 0),
      low_stock_level: Math.max(0, input.lowStockLevel || 0),
      updated_at: todayISO(),
    })
    .eq("id", id)
    .select("*")
    .single();

  throwIfSupabaseError(error);
  return mapInventoryRow(data as InventoryItemRow);
}

export async function deleteInventoryItem(id: string): Promise<void> {
  const { data, error } = await supabase.from("inventory_items").delete().eq("id", id).select("id");
  throwIfSupabaseError(error);
  if (!data?.length) throw new Error("Item not found. It may have already been deleted.");
}

/** Called by billing RPC — kept for API compatibility with the mock layer. */
export async function decrementStock(id: string, quantity: number): Promise<void> {
  const { data: existing, error: fetchError } = await supabase.from("inventory_items").select("quantity").eq("id", id).maybeSingle();
  throwIfSupabaseError(fetchError);
  if (!existing) return;

  const { error } = await supabase
    .from("inventory_items")
    .update({
      quantity: Math.max(0, existing.quantity - quantity),
      updated_at: todayISO(),
    })
    .eq("id", id);

  throwIfSupabaseError(error);
}
