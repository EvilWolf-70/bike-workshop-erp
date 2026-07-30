import type { WorkshopProfile } from "../../types/settings";
import { mapWorkshopProfileRow } from "../../lib/mappers";
import { normalizePhone, supabase, throwIfSupabaseError } from "../../lib/supabase";
import type { WorkshopProfileRow } from "../../types/database";

export async function fetchWorkshopProfile(): Promise<WorkshopProfile> {
  const { data, error } = await supabase.from("workshop_profile").select("*").eq("id", 1).maybeSingle();
  throwIfSupabaseError(error);

  if (!data) {
    throw new Error("Workshop profile not found. Run supabase/seed.sql to initialize settings.");
  }

  return mapWorkshopProfileRow(data as WorkshopProfileRow);
}

export async function updateWorkshopProfile(input: WorkshopProfile): Promise<WorkshopProfile> {
  if (!input.workshopName.trim()) {
    throw new Error("Workshop name is required.");
  }
  const digits = normalizePhone(input.phone);
  if (digits.length !== 10) {
    throw new Error("Enter a valid 10-digit phone number.");
  }

  const row = {
    workshop_name: input.workshopName.trim(),
    owner_name: input.ownerName.trim(),
    gst_number: input.gstNumber.trim(),
    address: input.address.trim(),
    phone: input.phone.trim(),
    invoice_footer: input.invoiceFooter.trim(),
    logo_data_url: input.logoDataUrl ?? null,
  };

  const { data, error } = await supabase.from("workshop_profile").update(row).eq("id", 1).select("*").single();
  throwIfSupabaseError(error);

  return mapWorkshopProfileRow(data as WorkshopProfileRow);
}
