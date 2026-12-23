export const EXPENSE_CATEGORIES = [
  "RENT",
  "SALARY",
  "UTILITIES",
  "TRANSPORT",
  "MAINTENANCE",
  "OTHER",
] as const;

export type ExpenseCategoryName = (typeof EXPENSE_CATEGORIES)[number];

export const EXPENSE_LABELS: Record<ExpenseCategoryName, string> = {
  RENT: "Sewa",
  SALARY: "Gaji",
  UTILITIES: "Listrik, air, dan internet",
  TRANSPORT: "Transportasi",
  MAINTENANCE: "Perawatan dan perbaikan",
  OTHER: "Lainnya",
};