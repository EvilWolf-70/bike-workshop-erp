import type { Customer, CustomerInput, CustomerHistory } from "../../types/customer";
import { mapCustomerRow, billGrandTotal } from "../../lib/mappers";
import { makeId, normalizePhone, supabase, throwIfSupabaseError, todayISO } from "../../lib/supabase";
import type { BillRow, CustomerRow, JobCardRow, VehicleRow } from "../../types/database";
import { computeBillTotals } from "../../types/billing";
import { jobCardTotal } from "../../types/jobcard";

async function loadCustomerStats(customerIds: string[]) {
  const stats = new Map<string, { vehicleCount: number; totalJobs: number; totalSpend: number; lastVisit: string | null }>();

  for (const id of customerIds) {
    stats.set(id, { vehicleCount: 0, totalJobs: 0, totalSpend: 0, lastVisit: null });
  }

  if (customerIds.length === 0) return stats;

  const [{ data: vehicles, error: vehiclesError }, { data: jobCards, error: jobCardsError }, { data: bills, error: billsError }] =
    await Promise.all([
      supabase.from("vehicles").select("owner_id").in("owner_id", customerIds),
      supabase.from("job_cards").select("customer_id, updated_at").in("customer_id", customerIds),
      supabase.from("bills").select("*"),
    ]);

  throwIfSupabaseError(vehiclesError);
  throwIfSupabaseError(jobCardsError);
  throwIfSupabaseError(billsError);

  for (const vehicle of vehicles ?? []) {
    const entry = stats.get(vehicle.owner_id);
    if (entry) entry.vehicleCount += 1;
  }

  for (const job of jobCards ?? []) {
    const entry = stats.get(job.customer_id);
    if (!entry) continue;
    entry.totalJobs += 1;
    if (!entry.lastVisit || job.updated_at > entry.lastVisit) {
      entry.lastVisit = job.updated_at;
    }
  }

  const { data: allJobCards } = await supabase.from("job_cards").select("id, customer_id").in("customer_id", customerIds);
  const jobToCustomer = new Map((allJobCards ?? []).map((j) => [j.id, j.customer_id]));

  for (const bill of (bills ?? []) as BillRow[]) {
    const customerId = jobToCustomer.get(bill.job_card_id);
    if (!customerId) continue;
    const entry = stats.get(customerId);
    if (!entry) continue;
    entry.totalSpend += billGrandTotal(bill);
    if (!entry.lastVisit || bill.created_at > entry.lastVisit) {
      entry.lastVisit = bill.created_at;
    }
  }

  return stats;
}

export async function fetchCustomers(): Promise<Customer[]> {
  const { data, error } = await supabase.from("customers").select("*");
  throwIfSupabaseError(error);

  const rows = (data ?? []) as CustomerRow[];
  const stats = await loadCustomerStats(rows.map((r) => r.id));

  return rows
    .map((row) => mapCustomerRow(row, stats.get(row.id)!))
    .sort((a, b) => (b.lastVisit ?? b.createdAt).localeCompare(a.lastVisit ?? a.createdAt));
}

export async function createCustomer(input: CustomerInput): Promise<Customer> {
  const phone = normalizePhone(input.phone);
  if (phone.length !== 10) {
    throw new Error("Enter a valid 10-digit phone number.");
  }
  if (!input.name.trim()) {
    throw new Error("Customer name is required.");
  }

  const { data: existing, error: existingError } = await supabase.from("customers").select("id, phone");
  throwIfSupabaseError(existingError);
  if ((existing ?? []).some((c) => normalizePhone(c.phone) === phone)) {
    throw new Error("A customer with this phone number already exists.");
  }

  const row = {
    id: makeId("c"),
    name: input.name.trim(),
    phone: input.phone.trim(),
    whatsapp: input.whatsapp.trim() || input.phone.trim(),
    address: input.address.trim(),
    created_at: todayISO(),
  };

  const { data, error } = await supabase.from("customers").insert(row).select("*").single();
  throwIfSupabaseError(error);

  return mapCustomerRow(data as CustomerRow, { vehicleCount: 0, totalJobs: 0, totalSpend: 0, lastVisit: null });
}

export async function updateCustomer(id: string, input: CustomerInput): Promise<Customer> {
  const phone = normalizePhone(input.phone);
  if (phone.length !== 10) {
    throw new Error("Enter a valid 10-digit phone number.");
  }

  const { data: allCustomers, error: listError } = await supabase.from("customers").select("*");
  throwIfSupabaseError(listError);

  const rows = (allCustomers ?? []) as CustomerRow[];
  if (rows.some((c) => c.id !== id && normalizePhone(c.phone) === phone)) {
    throw new Error("A customer with this phone number already exists.");
  }
  if (!rows.some((c) => c.id === id)) {
    throw new Error("Customer not found. It may have been deleted.");
  }

  const { data, error } = await supabase
    .from("customers")
    .update({
      name: input.name.trim(),
      phone: input.phone.trim(),
      whatsapp: input.whatsapp.trim() || input.phone.trim(),
      address: input.address.trim(),
    })
    .eq("id", id)
    .select("*")
    .single();

  throwIfSupabaseError(error);
  const stats = await loadCustomerStats([id]);
  return mapCustomerRow(data as CustomerRow, stats.get(id)!);
}

export async function deleteCustomer(id: string): Promise<void> {
  const { data, error } = await supabase.from("customers").delete().eq("id", id).select("id");
  throwIfSupabaseError(error);
  if (!data?.length) {
    throw new Error("Customer not found. It may have already been deleted.");
  }
}

export async function fetchCustomerHistory(id: string): Promise<CustomerHistory> {
  const { data: customer, error: customerError } = await supabase.from("customers").select("id").eq("id", id).maybeSingle();
  throwIfSupabaseError(customerError);
  if (!customer) {
    throw new Error("Customer not found.");
  }

  const [{ data: vehicles, error: vehiclesError }, { data: jobCards, error: jobCardsError }, { data: bills, error: billsError }] =
    await Promise.all([
      supabase.from("vehicles").select("*").eq("owner_id", id),
      supabase.from("job_cards").select("*").eq("customer_id", id).order("updated_at", { ascending: false }),
      supabase.from("bills").select("*"),
    ]);

  throwIfSupabaseError(vehiclesError);
  throwIfSupabaseError(jobCardsError);
  throwIfSupabaseError(billsError);

  const billByJobId = new Map((bills ?? []).map((b: BillRow) => [b.job_card_id, b]));

  return {
    vehicles: ((vehicles ?? []) as VehicleRow[]).map((v) => ({
      id: v.id,
      registrationNumber: v.registration_number,
      brand: v.brand,
      model: v.model,
    })),
    jobs: ((jobCards ?? []) as JobCardRow[]).map((j) => {
      const bill = billByJobId.get(j.id);
      const total = bill
        ? computeBillTotals({
            parts: bill.parts ?? [],
            labourCost: Number(bill.labour_cost),
            discountPercent: Number(bill.discount_percent),
            gstPercent: Number(bill.gst_percent),
          }).grandTotal
        : jobCardTotal({ parts: j.parts ?? [], labourCost: Number(j.labour_cost) });

      return {
        id: j.id,
        jobCardNumber: j.job_card_number,
        vehicleRegistration: j.vehicle_registration,
        date: j.updated_at,
        status: j.status,
        total,
      };
    }),
  };
}
