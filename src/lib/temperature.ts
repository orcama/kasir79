export const TEMPERATURES = ["HOT", "COLD"] as const;
export type TemperatureName = (typeof TEMPERATURES)[number];

export const TEMPERATURE_LABELS: Record<TemperatureName, string> = {
  HOT: "Hangat",
  COLD: "Dingin",
};

/** Nama barang dengan pilihannya, misalnya "Teh Manis (Dingin)". */
export function formatItemName(name: string, temperature: TemperatureName | null | undefined): string {
  return temperature ? `${name} (${TEMPERATURE_LABELS[temperature]})` : name;
}