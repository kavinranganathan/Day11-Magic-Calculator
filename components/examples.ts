export interface ExampleGroup {
  label: string;
  emoji: string;
  items: string[];
}

// Curated showcase of what the engine can do, grouped by theme.
export const EXAMPLE_GROUPS: ExampleGroup[] = [
  {
    label: "Time",
    emoji: "⏳",
    items: ["23 days + 1 day", "23 hour + 1 hour", "2 hours + 30 minutes", "90 min in hours", "1 year - 100 days"],
  },
  {
    label: "Money",
    emoji: "💰",
    items: ["24 rupees + 1 lakh", "2 crore + 50 lakh", "1 million dollars in rupees", "₹999 * 12", "250 euros in usd"],
  },
  {
    label: "Angles · 360°",
    emoji: "🧭",
    items: ["90° + 90°", "360 degrees in turns", "180 degrees in radians", "1 turn - 45°", "3 right angles"],
  },
  {
    label: "Distance",
    emoji: "📏",
    items: ["5 km in miles", "1 mile + 100 meters", "26.2 miles in km", "1 light-year in km", "6 ft 2 in"],
  },
  {
    label: "Weight",
    emoji: "⚖️",
    items: ["1 kg + 500 g", "150 lb in kg", "2.5 tonnes in kg", "1 kg - 250 g", "10 stone in kg"],
  },
  {
    label: "Speed & data",
    emoji: "⚡",
    items: ["100 km / 2 hours in km/h", "60 mph in km/h", "1 GB in MB", "1 TiB in GiB", "500 GB + 700 GB"],
  },
  {
    label: "Words & temp",
    emoji: "🔤",
    items: ["twenty three days + one day", "two dozen", "two lakh fifty thousand", "100 celsius in fahrenheit", "98.6 f in c"],
  },
];

export const HERO_EXAMPLES = ["23 days + 1 hour", "24 rupees + 1 lakh", "90° + 90°", "5 km in miles"];
