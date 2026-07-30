import type { Bill } from "../../types/billing";
import { computeBillTotals } from "../../types/billing";
import type { Customer } from "../../types/customer";
import type { InventoryItem } from "../../types/inventory";
import { fetchBills } from "./billingService";
import { fetchCustomers } from "./customerService";
import { fetchInventoryItems } from "./inventoryService";

export interface DailySalesReport {
  date: string;
  bills: Bill[];
  totalRevenue: number;
  billCount: number;
}

export interface MonthlySalesDay {
  date: string;
  revenue: number;
  billCount: number;
}

export interface MonthlySalesReport {
  month: string; // "YYYY-MM"
  days: MonthlySalesDay[];
  totalRevenue: number;
  billCount: number;
}

export interface InventorySummaryReport {
  items: InventoryItem[];
  totalStockValue: number; // valued at purchase price
  totalPotentialRevenue: number; // valued at selling price
  lowStockCount: number;
}

export interface CustomerSummaryReport {
  customers: Customer[];
  totalCustomers: number;
  totalLifetimeRevenue: number;
}

export async function fetchDailySales(dateISO: string): Promise<DailySalesReport> {
  const bills = await fetchBills();
  const dayBills = bills.filter((b) => b.createdAt === dateISO);
  return {
    date: dateISO,
    bills: dayBills,
    totalRevenue: dayBills.reduce((sum, b) => sum + computeBillTotals(b).grandTotal, 0),
    billCount: dayBills.length,
  };
}

export async function fetchMonthlySales(monthISO: string): Promise<MonthlySalesReport> {
  const bills = await fetchBills();
  const monthBills = bills.filter((b) => b.createdAt.startsWith(monthISO));

  const byDate = new Map<string, { revenue: number; billCount: number }>();
  for (const bill of monthBills) {
    const entry = byDate.get(bill.createdAt) ?? { revenue: 0, billCount: 0 };
    entry.revenue += computeBillTotals(bill).grandTotal;
    entry.billCount += 1;
    byDate.set(bill.createdAt, entry);
  }

  const days = Array.from(byDate.entries())
    .map(([date, v]) => ({ date, ...v }))
    .sort((a, b) => b.date.localeCompare(a.date));

  return {
    month: monthISO,
    days,
    totalRevenue: days.reduce((s, d) => s + d.revenue, 0),
    billCount: monthBills.length,
  };
}

export async function fetchInventorySummary(): Promise<InventorySummaryReport> {
  const items = await fetchInventoryItems();
  return {
    items,
    totalStockValue: items.reduce((s, i) => s + i.quantity * i.purchasePrice, 0),
    totalPotentialRevenue: items.reduce((s, i) => s + i.quantity * i.sellingPrice, 0),
    lowStockCount: items.filter((i) => i.quantity <= i.lowStockLevel).length,
  };
}

export async function fetchCustomerSummary(): Promise<CustomerSummaryReport> {
  const customers = await fetchCustomers();
  return {
    customers: [...customers].sort((a, b) => b.totalSpend - a.totalSpend),
    totalCustomers: customers.length,
    totalLifetimeRevenue: customers.reduce((s, c) => s + c.totalSpend, 0),
  };
}
