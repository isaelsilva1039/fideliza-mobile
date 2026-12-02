// Derive the complete company palette without changing the public site theme.
export function mixColor(color: string, target: string, weight: number): string {
  return "#" + [1, 3, 5].map(i => Math.round(parseInt(color.slice(i, i + 2), 16) * (1 - weight) + parseInt(target.slice(i, i + 2), 16) * weight).toString(16).padStart(2, "0")).join("");
}
function luminance(hex: string): number {
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
}
export function contrastRatio(a: string, b: string): number {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}
export function readableColor(color: string, background: string, minimum = 4.5): string {
  if (contrastRatio(color, background) >= minimum) return color;
  const target = contrastRatio("#000000", background) > contrastRatio("#FFFFFF", background) ? "#000000" : "#FFFFFF";
  for (let step = 1; step <= 100; step++) {
    const candidate = mixColor(color, target, step / 100);
    if (contrastRatio(candidate, background) >= minimum) return candidate;
  }
  return target;
}
export function companyPalette(primary: string, secondary: string, dark: boolean): Record<string, string> {
  const surface = dark ? "#141416" : "#FFFFFF";
  const background = mixColor(primary, dark ? "#0B0B0C" : "#FFFFFF", dark ? .96 : .985);
  const secondarySurface = dark ? mixColor(secondary, "#000000", .75) : secondary;
  const accent = mixColor(secondary, dark ? "#141416" : "#FFFFFF", dark ? .75 : .7);
  const heading = readableColor(primary, surface);
  const text = dark ? "#F2F2F3" : "#202027";
  const primaryText = readableColor("#FFFFFF", primary);
  const border = mixColor(primary, dark ? "#242426" : "#FFFFFF", dark ? .85 : .87);
  const result: Record<string, string> = {
    primary, "primary-foreground": primaryText, secondary: secondarySurface,
    "secondary-foreground": readableColor(primary, secondarySurface), heading,
    background, foreground: text, card: surface, "card-foreground": text,
    popover: surface, "popover-foreground": text,
    accent, "accent-foreground": readableColor(primary, accent),
    muted: mixColor(primary, dark ? "#1C1C1F" : "#FFFFFF", .96),
    "muted-foreground": dark ? "#A1A1A6" : "#666670", border, input: border, ring: primary,
    sidebar: surface, "sidebar-foreground": text, "sidebar-primary": primary,
    "sidebar-primary-foreground": primaryText, "sidebar-accent": accent,
    "sidebar-accent-foreground": readableColor(primary, accent), "sidebar-border": border, "sidebar-ring": primary,
    success: heading, "success-foreground": readableColor("#FFFFFF", heading), "success-subtle": accent,
    "chart-1": readableColor(primary, surface, 3), "chart-2": readableColor(secondary, surface, 3),
    "chart-3": readableColor(mixColor(primary, "#FFFFFF", .3), surface, 3),
    "chart-4": readableColor(mixColor(secondary, "#000000", .25), surface, 3),
    "chart-5": readableColor(mixColor(primary, secondary, .5), surface, 3),
    "chart-grid": border, "chart-axis": border, "chart-muted": mixColor(primary, surface, .7),
  };
  const steps: Record<string, number> = {50:.97,100:.9,200:.78,300:.6,400:.3,500:0,600:.16,700:.33,800:.5,900:.68};
  for (const [step, weight] of Object.entries(steps)) result["brand-" + step] = mixColor(primary, Number(step) < 500 ? "#FFFFFF" : "#000000", weight);
  return result;
}
