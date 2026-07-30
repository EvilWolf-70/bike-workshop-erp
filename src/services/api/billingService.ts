import type { Bill, BillInput } from "../../types/billing";
import { mapBillRow } from "../../lib/mappers";
import { makeId, supabase, throwIfSupabaseError } from "../../lib/supabase";
import type { BillRow } from "../../types/database";
import { fetchJobCards } from "./jobCardService";

export const PAYMENT_METHODS: Bill["paymentMethod"][] = ["Cash", "UPI", "Card", "Bank Transfer"];
export const DEFAULT_GST_PERCENT = 18;

export async function fetchBills(): Promise<Bill[]> {
  const { data, error } = await supabase.from("bills").select("*");
  throwIfSupabaseError(error);

  return ((data ?? []) as BillRow[])
    .map(mapBillRow)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.invoiceNumber.localeCompare(a.invoiceNumber));
}

export async function fetchBillableJobCards() {
  const jobCards = await fetchJobCards();
  const { data: bills, error } = await supabase.from("bills").select("job_card_id");
  throwIfSupabaseError(error);

  const billedJobCardIds = new Set((bills ?? []).map((b) => b.job_card_id));
  return jobCards.filter((j) => !billedJobCardIds.has(j.id));
}

export async function createBill(input: BillInput): Promise<Bill> {
  if (!input.jobCardId) {
    throw new Error("Select a job card to bill.");
  }

  const { data: existingBill, error: existingError } = await supabase
    .from("bills")
    .select("id")
    .eq("job_card_id", input.jobCardId)
    .maybeSingle();
  throwIfSupabaseError(existingError);
  if (existingBill) {
    throw new Error("This job card has already been billed.");
  }

  const { data, error } = await supabase.rpc("create_bill_with_stock", {
    p_id: makeId("b"),
    p_job_card_id: input.jobCardId,
    p_discount_percent: input.discountPercent || 0,
    p_gst_percent: input.gstPercent ?? DEFAULT_GST_PERCENT,
    p_payment_method: input.paymentMethod,
    p_status: input.status,
  });

  throwIfSupabaseError(error);
  return mapBillRow(data as BillRow);
}

export async function updateBillStatus(id: string, status: Bill["status"]): Promise<Bill> {
  const { data, error } = await supabase.from("bills").update({ status }).eq("id", id).select("*").maybeSingle();
  throwIfSupabaseError(error);
  if (!data) {
    throw new Error("Bill not found. It may have been deleted.");
  }
  return mapBillRow(data as BillRow);
}

export async function deleteBill(id: string): Promise<void> {
  const { data, error } = await supabase.from("bills").delete().eq("id", id).select("id");
  throwIfSupabaseError(error);
  if (!data?.length) {
    throw new Error("Bill not found. It may have already been deleted.");
  }
}
