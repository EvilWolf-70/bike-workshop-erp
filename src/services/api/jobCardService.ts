import type { JobCard, JobCardInput } from "../../types/jobcard";
import { mapJobCardRow } from "../../lib/mappers";
import { makeId, supabase, throwIfSupabaseError, todayISO } from "../../lib/supabase";
import type { JobCardRow } from "../../types/database";
import { fetchVehicles } from "./vehicleService";

export const MECHANICS = ["Selvam", "Karthik", "Ravi", "Muthu"];

export async function fetchJobCards(): Promise<JobCard[]> {
  const { data, error } = await supabase.from("job_cards").select("*");
  throwIfSupabaseError(error);

  return ((data ?? []) as JobCardRow[])
    .map(mapJobCardRow)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.jobCardNumber.localeCompare(a.jobCardNumber));
}

export async function fetchVehicleOptions() {
  const vehicles = await fetchVehicles();
  return vehicles.map((v) => ({
    id: v.id,
    registrationNumber: v.registrationNumber,
    brand: v.brand,
    model: v.model,
    ownerId: v.ownerId,
    ownerName: v.ownerName,
    ownerPhone: v.ownerPhone,
  }));
}

export async function createJobCard(input: JobCardInput): Promise<JobCard> {
  if (!input.vehicleId) {
    throw new Error("Select a vehicle for this job card.");
  }
  if (!input.complaint.trim()) {
    throw new Error("Describe the customer's complaint.");
  }

  const vehicles = await fetchVehicles();
  const vehicle = vehicles.find((v) => v.id === input.vehicleId);
  if (!vehicle) {
    throw new Error("Selected vehicle could not be found.");
  }

  const { data: jobCardNumber, error: numberError } = await supabase.rpc("next_job_card_number");
  throwIfSupabaseError(numberError);

  const today = todayISO();
  const row = {
    id: makeId("j"),
    job_card_number: jobCardNumber as string,
    vehicle_id: vehicle.id,
    vehicle_registration: vehicle.registrationNumber,
    vehicle_brand: vehicle.brand,
    vehicle_model: vehicle.model,
    customer_id: vehicle.ownerId,
    customer_name: vehicle.ownerName,
    customer_phone: vehicle.ownerPhone,
    complaint: input.complaint.trim(),
    inspection_notes: input.inspectionNotes.trim(),
    assigned_mechanic: input.assignedMechanic,
    parts: input.parts,
    labour_cost: input.labourCost || 0,
    status: input.status,
    created_at: today,
    updated_at: today,
  };

  const { data, error } = await supabase.from("job_cards").insert(row).select("*").single();
  throwIfSupabaseError(error);

  return mapJobCardRow(data as JobCardRow);
}

export async function updateJobCard(id: string, input: JobCardInput): Promise<JobCard> {
  if (!input.complaint.trim()) {
    throw new Error("Describe the customer's complaint.");
  }

  const { data: existing, error: existingError } = await supabase.from("job_cards").select("*").eq("id", id).maybeSingle();
  throwIfSupabaseError(existingError);
  if (!existing) {
    throw new Error("Job card not found. It may have been deleted.");
  }

  const current = existing as JobCardRow;
  let vehicleFields = {
    vehicle_id: current.vehicle_id,
    vehicle_registration: current.vehicle_registration,
    vehicle_brand: current.vehicle_brand,
    vehicle_model: current.vehicle_model,
    customer_id: current.customer_id,
    customer_name: current.customer_name,
    customer_phone: current.customer_phone,
  };

  if (input.vehicleId !== current.vehicle_id) {
    const vehicles = await fetchVehicles();
    const vehicle = vehicles.find((v) => v.id === input.vehicleId);
    if (!vehicle) throw new Error("Selected vehicle could not be found.");
    vehicleFields = {
      vehicle_id: vehicle.id,
      vehicle_registration: vehicle.registrationNumber,
      vehicle_brand: vehicle.brand,
      vehicle_model: vehicle.model,
      customer_id: vehicle.ownerId,
      customer_name: vehicle.ownerName,
      customer_phone: vehicle.ownerPhone,
    };
  }

  const { data, error } = await supabase
    .from("job_cards")
    .update({
      ...vehicleFields,
      complaint: input.complaint.trim(),
      inspection_notes: input.inspectionNotes.trim(),
      assigned_mechanic: input.assignedMechanic,
      parts: input.parts,
      labour_cost: input.labourCost || 0,
      status: input.status,
      updated_at: todayISO(),
    })
    .eq("id", id)
    .select("*")
    .single();

  throwIfSupabaseError(error);
  return mapJobCardRow(data as JobCardRow);
}

export async function deleteJobCard(id: string): Promise<void> {
  const { data, error } = await supabase.from("job_cards").delete().eq("id", id).select("id");
  throwIfSupabaseError(error);
  if (!data?.length) {
    throw new Error("Job card not found. It may have already been deleted.");
  }
}
