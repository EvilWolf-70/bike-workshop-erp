import type { Vehicle, VehicleInput, VehicleHistory } from "../../types/vehicle";
import { mapVehicleRow } from "../../lib/mappers";
import { makeId, supabase, throwIfSupabaseError, todayISO } from "../../lib/supabase";
import type { CustomerRow, JobCardRow, VehicleRow } from "../../types/database";
import { fetchCustomers } from "./customerService";
import { computeBillTotals } from "../../types/billing";
import { jobCardTotal } from "../../types/jobcard";
import type { BillRow } from "../../types/database";

const REG_PATTERN = /^[A-Z]{2}\s?\d{1,2}\s?[A-Z]{1,2}\s?\d{1,4}$/i;

async function loadVehicleStats(vehicleIds: string[]) {
  const stats = new Map<string, { totalJobs: number; lastServiceDate: string | null }>();
  for (const id of vehicleIds) {
    stats.set(id, { totalJobs: 0, lastServiceDate: null });
  }
  if (vehicleIds.length === 0) return stats;

  const { data: jobCards, error } = await supabase.from("job_cards").select("vehicle_id, updated_at").in("vehicle_id", vehicleIds);
  throwIfSupabaseError(error);

  for (const job of jobCards ?? []) {
    const entry = stats.get(job.vehicle_id);
    if (!entry) continue;
    entry.totalJobs += 1;
    if (!entry.lastServiceDate || job.updated_at > entry.lastServiceDate) {
      entry.lastServiceDate = job.updated_at;
    }
  }

  return stats;
}

async function mapVehicleRows(rows: VehicleRow[]): Promise<Vehicle[]> {
  const ownerIds = [...new Set(rows.map((r) => r.owner_id))];
  const { data: owners, error } = await supabase.from("customers").select("id, name, phone").in("id", ownerIds);
  throwIfSupabaseError(error);

  const ownerMap = new Map((owners ?? []).map((o: Pick<CustomerRow, "id" | "name" | "phone">) => [o.id, o]));
  const stats = await loadVehicleStats(rows.map((r) => r.id));

  return rows.map((row) => {
    const owner = ownerMap.get(row.owner_id) ?? { name: "Unknown", phone: "" };
    return mapVehicleRow(row, owner, stats.get(row.id)!);
  });
}

export async function fetchVehicles(): Promise<Vehicle[]> {
  const { data, error } = await supabase.from("vehicles").select("*");
  throwIfSupabaseError(error);

  const vehicles = await mapVehicleRows((data ?? []) as VehicleRow[]);
  return vehicles.sort((a, b) => (b.lastServiceDate ?? b.createdAt).localeCompare(a.lastServiceDate ?? a.createdAt));
}

export async function fetchOwnerOptions() {
  const customers = await fetchCustomers();
  return customers.map((c) => ({ id: c.id, name: c.name, phone: c.phone }));
}

export async function createVehicle(input: VehicleInput): Promise<Vehicle> {
  const reg = input.registrationNumber.trim().toUpperCase();
  if (!REG_PATTERN.test(reg)) {
    throw new Error("Enter a valid registration number, e.g. TN 74 AB 4521.");
  }
  if (!input.ownerId) {
    throw new Error("Select an owner for this vehicle.");
  }

  const { data: existingVehicles, error: listError } = await supabase.from("vehicles").select("registration_number");
  throwIfSupabaseError(listError);
  if ((existingVehicles ?? []).some((v) => v.registration_number.replace(/\s/g, "") === reg.replace(/\s/g, ""))) {
    throw new Error("A vehicle with this registration number already exists.");
  }

  const { data: owner, error: ownerError } = await supabase
    .from("customers")
    .select("id, name, phone")
    .eq("id", input.ownerId)
    .maybeSingle();
  throwIfSupabaseError(ownerError);
  if (!owner) {
    throw new Error("Selected owner could not be found.");
  }

  const row = {
    id: makeId("v"),
    registration_number: reg,
    brand: input.brand.trim(),
    model: input.model.trim(),
    owner_id: owner.id,
    engine_number: input.engineNumber.trim(),
    chassis_number: input.chassisNumber.trim(),
    odometer: input.odometer || 0,
    created_at: todayISO(),
  };

  const { data, error } = await supabase.from("vehicles").insert(row).select("*").single();
  throwIfSupabaseError(error);

  const [vehicle] = await mapVehicleRows([data as VehicleRow]);
  return vehicle;
}

export async function updateVehicle(id: string, input: VehicleInput): Promise<Vehicle> {
  const reg = input.registrationNumber.trim().toUpperCase();
  if (!REG_PATTERN.test(reg)) {
    throw new Error("Enter a valid registration number, e.g. TN 74 AB 4521.");
  }

  const { data: allVehicles, error: listError } = await supabase.from("vehicles").select("*");
  throwIfSupabaseError(listError);

  const rows = (allVehicles ?? []) as VehicleRow[];
  if (rows.some((v) => v.id !== id && v.registration_number.replace(/\s/g, "") === reg.replace(/\s/g, ""))) {
    throw new Error("A vehicle with this registration number already exists.");
  }
  if (!rows.some((v) => v.id === id)) {
    throw new Error("Vehicle not found. It may have been deleted.");
  }

  const existing = rows.find((v) => v.id === id)!;
  const { data: owner, error: ownerError } = await supabase
    .from("customers")
    .select("id, name, phone")
    .eq("id", input.ownerId)
    .maybeSingle();
  throwIfSupabaseError(ownerError);

  const ownerId = owner?.id ?? existing.owner_id;

  const { data, error } = await supabase
    .from("vehicles")
    .update({
      registration_number: reg,
      brand: input.brand.trim(),
      model: input.model.trim(),
      owner_id: ownerId,
      engine_number: input.engineNumber.trim(),
      chassis_number: input.chassisNumber.trim(),
      odometer: input.odometer || 0,
    })
    .eq("id", id)
    .select("*")
    .single();

  throwIfSupabaseError(error);
  const [vehicle] = await mapVehicleRows([data as VehicleRow]);
  return vehicle;
}

export async function deleteVehicle(id: string): Promise<void> {
  const { data, error } = await supabase.from("vehicles").delete().eq("id", id).select("id");
  throwIfSupabaseError(error);
  if (!data?.length) {
    throw new Error("Vehicle not found. It may have already been deleted.");
  }
}

export async function fetchVehicleHistory(id: string): Promise<VehicleHistory> {
  const { data: vehicle, error: vehicleError } = await supabase.from("vehicles").select("id").eq("id", id).maybeSingle();
  throwIfSupabaseError(vehicleError);
  if (!vehicle) {
    throw new Error("Vehicle not found.");
  }

  const [{ data: jobCards, error: jobCardsError }, { data: bills, error: billsError }] = await Promise.all([
    supabase.from("job_cards").select("*").eq("vehicle_id", id).order("updated_at", { ascending: false }),
    supabase.from("bills").select("*"),
  ]);

  throwIfSupabaseError(jobCardsError);
  throwIfSupabaseError(billsError);

  const billByJobId = new Map((bills ?? []).map((b: BillRow) => [b.job_card_id, b]));

  return {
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
        date: j.updated_at,
        status: j.status,
        complaint: j.complaint,
        total,
      };
    }),
  };
}
