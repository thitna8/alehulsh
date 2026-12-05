/** Alehulish Design System — Typography Scale & Amharic-safe line-heights */
export const TYPOGRAPHY = {
  fontFamily: {
    sans: '"Inter", "Noto Sans Ethiopic", ui-sans-serif, system-ui, -apple-system, sans-serif',
    display: '"Manrope", "Inter", "Noto Sans Ethiopic", ui-sans-serif, system-ui, sans-serif',
  },
  scale: {
    hero: "font-display text-[24px] font-bold leading-[1.3] tracking-[-0.01em]",
    h1: "font-display text-[20px] font-bold leading-[1.35]",
    h2: "font-display text-[17px] font-bold leading-[1.4]",
    kicker: "text-[12px] font-semibold uppercase tracking-[0.08em]",
    body: "text-[15px] leading-[1.6]",
    bodySm: "text-[14px] leading-[1.55]",
    caption: "text-[13px] leading-[1.5]",
    micro: "text-[12px] leading-[1.4]",
  },
} as const;
