import { BadRequestException } from "@nestjs/common";
import {
  CONVERSION_PRODUCT_PLANS,
  MARKETPLACE_PLATFORMS,
  PLATFORM_SCOPES,
  type MarketplacePlatform,
  type PlatformScope,
} from "../common/conversion-options";

const GSTIN_RE = /^[0-9A-Z]{15}$/;

export type ConversionDetailsInput = {
  email?: unknown;
  gstStatus?: unknown;
  gstin?: unknown;
  address?: unknown;
  city?: unknown;
  state?: unknown;
  pincode?: unknown;
  salesAmount?: unknown;
  amountPaid?: unknown;
  conversionProductPlan?: unknown;
  marketplacePlatforms?: unknown;
  platformScope?: unknown;
};

function text(value: unknown): string {
  return String(value ?? "").trim();
}

export function inferPlatformScope(
  platforms: unknown,
  explicit?: unknown,
): PlatformScope | "" {
  const scope = text(explicit).toLowerCase();
  if ((PLATFORM_SCOPES as readonly string[]).includes(scope)) {
    return scope as PlatformScope;
  }
  const list = Array.isArray(platforms)
    ? platforms.filter((p) =>
        (MARKETPLACE_PLATFORMS as readonly string[]).includes(String(p)),
      )
    : [];
  if (list.length === MARKETPLACE_PLATFORMS.length) return "all";
  if (list.length === 1) return "single";
  return "";
}

export function platformsForScope(
  scope: PlatformScope,
  platforms: unknown,
): MarketplacePlatform[] {
  if (scope === "all") return [...MARKETPLACE_PLATFORMS];
  const list = Array.isArray(platforms)
    ? platforms
        .map((p) => String(p).trim().toLowerCase())
        .filter((p): p is MarketplacePlatform =>
          (MARKETPLACE_PLATFORMS as readonly string[]).includes(p),
        )
    : [];
  return [...new Set(list)];
}

export function assertConversionDetails(input: ConversionDetailsInput): {
  email: string;
  gstStatus: "YES" | "NO" | "APPLIED" | "APPLIED_THROUGH_US";
  gstin: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  salesAmount: number;
  amountPaid: number;
  conversionProductPlan: (typeof CONVERSION_PRODUCT_PLANS)[number];
  marketplacePlatforms: MarketplacePlatform[];
  platformScope: PlatformScope;
} {
  const email = text(input.email);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new BadRequestException("Email is required when converting a lead.");
  }

  const gstStatus = text(input.gstStatus).toUpperCase();
  if (!["YES", "NO", "APPLIED", "APPLIED_THROUGH_US"].includes(gstStatus)) {
    throw new BadRequestException(
      "GST status is required when converting a lead.",
    );
  }

  const gstin = text(input.gstin).toUpperCase();
  if (gstStatus === "YES" && !GSTIN_RE.test(gstin)) {
    throw new BadRequestException(
      "A 15-character GSTIN is required when GST status is Yes.",
    );
  }
  if (gstin && !GSTIN_RE.test(gstin)) {
    throw new BadRequestException("GSTIN must be 15 letters or digits.");
  }

  const address = text(input.address);
  const city = text(input.city);
  const state = text(input.state);
  const pincode = text(input.pincode);
  if (!address) {
    throw new BadRequestException(
      "Billing / home address is required when converting a lead.",
    );
  }
  if (!city) {
    throw new BadRequestException("City is required when converting a lead.");
  }
  if (!state) {
    throw new BadRequestException("State is required when converting a lead.");
  }
  if (!pincode) {
    throw new BadRequestException(
      "Pincode is required when converting a lead.",
    );
  }

  const plan = text(input.conversionProductPlan).toUpperCase();
  if (
    !CONVERSION_PRODUCT_PLANS.includes(
      plan as (typeof CONVERSION_PRODUCT_PLANS)[number],
    )
  ) {
    throw new BadRequestException(
      "Select a product / plan when marking the lead as converted.",
    );
  }

  const scope = inferPlatformScope(
    input.marketplacePlatforms,
    input.platformScope,
  );
  if (!scope) {
    throw new BadRequestException(
      "Select single-platform or all-platform scope when converting a lead.",
    );
  }
  const platforms = platformsForScope(scope, input.marketplacePlatforms);
  if (scope === "single" && platforms.length !== 1) {
    throw new BadRequestException(
      "Select exactly one marketplace platform for single-platform scope.",
    );
  }
  if (scope === "all" && platforms.length !== MARKETPLACE_PLATFORMS.length) {
    throw new BadRequestException(
      "All-platform scope includes Amazon, Flipkart, and Meesho.",
    );
  }

  const salesAmount = Number(input.salesAmount ?? 0);
  if (!Number.isFinite(salesAmount) || salesAmount <= 0) {
    throw new BadRequestException(
      "Sale amount is required when converting a lead.",
    );
  }
  const amountPaid =
    input.amountPaid == null || input.amountPaid === ""
      ? 0
      : Number(input.amountPaid);
  if (
    !Number.isFinite(amountPaid) ||
    amountPaid < 0 ||
    amountPaid > salesAmount
  ) {
    throw new BadRequestException(
      "Amount paid must be between 0 and the sale amount.",
    );
  }

  return {
    email,
    gstStatus: gstStatus as "YES" | "NO" | "APPLIED" | "APPLIED_THROUGH_US",
    gstin,
    address,
    city,
    state,
    pincode,
    salesAmount,
    amountPaid,
    conversionProductPlan: plan as (typeof CONVERSION_PRODUCT_PLANS)[number],
    marketplacePlatforms: platforms,
    platformScope: scope,
  };
}
