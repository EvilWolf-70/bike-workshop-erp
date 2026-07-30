import type { Bill } from "../types/billing";
import type { Customer } from "../types/customer";
import type { InventoryItem } from "../types/inventory";
import type { JobCard } from "../types/jobcard";
import type { WorkshopProfile } from "../types/settings";
import type { Vehicle } from "../types/vehicle";
import type {
  BillRow,
  CustomerRow,
  InventoryItemRow,
  JobCardRow,
  VehicleRow,
  WorkshopProfileRow,
} from "../types/database";
import { computeBillTotals } from "../types/billing";

export function mapCustomerRow(
  row: CustomerRow,
  stats: { vehicleCount: number; totalJobs: number; totalSpend: number; lastVisit: string | null }
): Customer {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    whatsapp: row.whatsapp,
    address: row.address,
    vehicleCount: stats.vehicleCount,
    totalJobs: stats.totalJobs,
    totalSpend: stats.totalSpend,
    lastVisit: stats.lastVisit,
    createdAt: row.created_at,
  };
}

export function mapVehicleRow(
  row: VehicleRow,
  owner: { name: string; phone: string },
  stats: { totalJobs: number; lastServiceDate: string | null }
): Vehicle {
  return {
    id: row.id,
    registrationNumber: row.registration_number,
    brand: row.brand,
    model: row.model,
    ownerId: row.owner_id,
    ownerName: owner.name,
    ownerPhone: owner.phone,
    engineNumber: row.engine_number,
    chassisNumber: row.chassis_number,
    odometer: row.odometer,
    totalJobs: stats.totalJobs,
    lastServiceDate: stats.lastServiceDate,
    createdAt: row.created_at,
  };
}

export function mapInventoryRow(row: InventoryItemRow): InventoryItem {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    quantity: row.quantity,
    purchasePrice: Number(row.purchase_price),
    sellingPrice: Number(row.selling_price),
    lowStockLevel: row.low_stock_level,
    updatedAt: row.updated_at,
  };
}

export function mapJobCardRow(row: JobCardRow): JobCard {
  return {
    id: row.id,
    jobCardNumber: row.job_card_number,
    vehicleId: row.vehicle_id,
    vehicleRegistration: row.vehicle_registration,
    vehicleBrand: row.vehicle_brand,
    vehicleModel: row.vehicle_model,
    customerId: row.customer_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    complaint: row.complaint,
    inspectionNotes: row.inspection_notes,
    assignedMechanic: row.assigned_mechanic,
    parts: row.parts ?? [],
    labourCost: Number(row.labour_cost),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapBillRow(row: BillRow): Bill {
  return {
    id: row.id,
    invoiceNumber: row.invoice_number,
    jobCardId: row.job_card_id,
    jobCardNumber: row.job_card_number,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    customerAddress: row.customer_address,
    vehicleRegistration: row.vehicle_registration,
    vehicleBrand: row.vehicle_brand,
    vehicleModel: row.vehicle_model,
    parts: row.parts ?? [],
    labourCost: Number(row.labour_cost),
    discountPercent: Number(row.discount_percent),
    gstPercent: Number(row.gst_percent),
    paymentMethod: row.payment_method,
    status: row.status,
    createdAt: row.created_at,
  };
}

export function mapWorkshopProfileRow(row: WorkshopProfileRow): WorkshopProfile {
  return {
    workshopName: row.workshop_name,
    ownerName: row.owner_name,
    gstNumber: row.gst_number,
    address: row.address,
    phone: row.phone,
    invoiceFooter: row.invoice_footer,
    logoDataUrl: row.logo_data_url ?? undefined,
  };
}

export function billGrandTotal(row: BillRow): number {
  return computeBillTotals({
    parts: row.parts ?? [],
    labourCost: Number(row.labour_cost),
    discountPercent: Number(row.discount_percent),
    gstPercent: Number(row.gst_percent),
  }).grandTotal;
}
