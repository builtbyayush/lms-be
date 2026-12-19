/** Product / plan codes persisted on the lead and sent to After Sales on conversion. */
export const CONVERSION_PRODUCT_PLANS = [
  "BASIC",
  "STANDARD",
  "PREMIUM",
  "ENTERPRISE",
] as const;
export type ConversionProductPlan = (typeof CONVERSION_PRODUCT_PLANS)[number];

export const CONVERSION_PRODUCT_PLAN_LABELS: Record<
  ConversionProductPlan,
  string
> = {
  BASIC: "Basic",
  STANDARD: "Standard",
  PREMIUM: "Premium",
  ENTERPRISE: "Enterprise",
};

/** Marketplace platforms for After Sales access (also used as track keys). */
export const MARKETPLACE_PLATFORMS = ["amazon", "flipkart", "meesho"] as const;
export type MarketplacePlatform = (typeof MARKETPLACE_PLATFORMS)[number];

/** Conversion coverage: one marketplace, or every marketplace. */
export const PLATFORM_SCOPES = ["single", "all"] as const;
export type PlatformScope = (typeof PLATFORM_SCOPES)[number];

export const MARKETPLACE_PLATFORM_LABELS: Record<MarketplacePlatform, string> =
  {
    amazon: "Amazon",
    flipkart: "Flipkart",
    meesho: "Meesho",
  };

/** After Sales track mapping (1:1 with platform slug today). */
export function platformsToTracks(
  platforms: MarketplacePlatform[],
): MarketplacePlatform[] {
  return [...platforms];
}
