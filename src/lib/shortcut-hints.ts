export interface ShortcutHint {
  symbol: string;
  label: string;
  note: string;
}

export const SHORTCUT_HINTS: readonly ShortcutHint[] = [
  { symbol: "km", label: "kilometers", note: "1 km = 1,000 m; about 0.621 mi." },
  { symbol: "cm", label: "centimeters", note: "1 cm = 10 mm; about 0.394 in." },
  { symbol: "mm", label: "millimeters", note: "1 mm = 0.1 cm; about 0.039 in." },
  { symbol: "ft", label: "feet", note: "1 ft = 12 in = 0.3048 m." },
  { symbol: "in", label: "inches", note: "1 in = 2.54 cm exactly." },
  { symbol: "lb", label: "pounds", note: "1 lb = 0.45359237 kg." },
  { symbol: "oz", label: "ounces", note: "1 oz (weight) = 28.3495 g. Fluid ounces are volume." },
  { symbol: "kg", label: "kilograms", note: "1 kg = 1,000 g; the SI base unit of mass." },
  { symbol: "L", label: "liters", note: "1 L = 1,000 mL; one cubic decimeter." },
  { symbol: "mL", label: "milliliters", note: "1 mL = 0.001 L; one cubic centimeter." },
  { symbol: "gal", label: "gallons", note: "1 US gal = 3.785411784 L; 1 imp gal = 4.54609 L." },
  { symbol: "°C", label: "Celsius", note: "Water freezes at 0 °C and boils at 100 °C." },
  { symbol: "°F", label: "Fahrenheit", note: "Water freezes at 32 °F and boils at 212 °F." },
  { symbol: "kW", label: "kilowatts", note: "1 kW = 1,000 W." },
];