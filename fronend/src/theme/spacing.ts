/** Alehulish Design System — Spacing & Safe-Area Utilities */
export const SPACING = {
  screenPaddingX: "px-4 sm:px-5",
  screenPaddingY: "py-4 sm:py-5",
  cardPadding: "p-4",
  sectionGap: "gap-5",
  itemGap: "gap-3",
  touchTargetMin: "min-h-[48px]",
  safeTop: "pt-[max(0.75rem,env(safe-area-inset-top))]",
  safeBottom: "pb-[max(0.5rem,env(safe-area-inset-bottom))]",
} as const;
