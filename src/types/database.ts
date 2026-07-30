import type { JobCardPart } from "./jobcard";

export type JobStatus = "Pending" | "In Progress" | "Completed" | "Delivered";
export type PaymentMethod = "Cash" | "UPI" | "Card" | "Bank Transfer";
export type BillStatus = "Unpaid" | "Paid";

export interface CustomerRow {
  id: string;
  name: string;
  phone: string;
  whatsapp: string;
  address: string;
  created_at: string;
}

export interface VehicleRow {
  id: string;
  registration_number: string;
  brand: string;
  model: string;
  owner_id: string;
  engine_number: string;
  chassis_number: string;
  odometer: number;
  created_at: string;
}

export interface InventoryItemRow {
  id: string;
  name: string;
  category: string;
  quantity: number;
  purchase_price: number;
  selling_price: number;
  low_stock_level: number;
  updated_at: string;
}

export interface JobCardRow {
  id: string;
  job_card_number: string;
  vehicle_id: string;
  vehicle_registration: string;
  vehicle_brand: string;
  vehicle_model: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string;
  complaint: string;
  inspection_notes: string;
  assigned_mechanic: string;
  parts: JobCardPart[];
  labour_cost: number;
  status: JobStatus;
  created_at: string;
  updated_at: string;
}

export interface BillRow {
  id: string;
  invoice_number: string;
  job_card_id: string;
  job_card_number: string;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  vehicle_registration: string;
  vehicle_brand: string;
  vehicle_model: string;
  parts: JobCardPart[];
  labour_cost: number;
  discount_percent: number;
  gst_percent: number;
  payment_method: PaymentMethod;
  status: BillStatus;
  created_at: string;
}

export interface WorkshopProfileRow {
  id: number;
  workshop_name: string;
  owner_name: string;
  gst_number: string;
  address: string;
  phone: string;
  invoice_footer: string;
  logo_data_url: string | null;
}

export interface Database {
  public: {
    Tables: {
      customers: {
        Row: CustomerRow;
        Insert: Omit<CustomerRow, "created_at"> & { created_at?: string };
        Update: Partial<CustomerRow>;
      };
      vehicles: {
        Row: VehicleRow;
        Insert: Omit<VehicleRow, "created_at"> & { created_at?: string };
        Update: Partial<VehicleRow>;
      };
      inventory_items: {
        Row: InventoryItemRow;
        Insert: Omit<InventoryItemRow, "updated_at"> & { updated_at?: string };
        Update: Partial<InventoryItemRow>;
      };
      job_cards: {
        Row: JobCardRow;
        Insert: Omit<JobCardRow, "created_at" | "updated_at"> & { created_at?: string; updated_at?: string };
        Update: Partial<JobCardRow>;
      };
      bills: {
        Row: BillRow;
        Insert: Omit<BillRow, "created_at"> & { created_at?: string };
        Update: Partial<BillRow>;
      };
      workshop_profile: {
        Row: WorkshopProfileRow;
        Insert: Omit<WorkshopProfileRow, "id"> & { id?: number };
        Update: Partial<WorkshopProfileRow>;
      };
    };
    Functions: {
      next_job_card_number: { Args: Record<string, never>; Returns: string };
      next_invoice_number: { Args: Record<string, never>; Returns: string };
      create_bill_with_stock: {
        Args: {
          p_id: string;
          p_job_card_id: string;
          p_discount_percent: number;
          p_gst_percent: number;
          p_payment_method: string;
          p_status: string;
        };
        Returns: BillRow;
      };
    };
  };
}
