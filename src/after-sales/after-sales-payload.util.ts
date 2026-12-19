import {
  MarketplacePlatform,
  platformsToTracks,
} from "../common/conversion-options";
import { GstStatus } from "../common/constants";

export type AfterSalesConvertedPayload = {
  idempotencyKey: string;
  lmsLeadId: string;
  lmsSaleId?: string;
  name?: string;
  mobile?: string;
  email?: string;
  state?: string;
  city?: string;
  address?: string;
  pincode?: string;
  gstStatus?: string;
  gstin?: string;
  companyName?: string;
  /** GST rate % when applicable (e.g. 18 for registered GST). */
  gstRate?: number;
  saleAmount?: number;
  amountPaid?: number;
  saleDate?: Date | string;
  salesExecutiveId?: string;
  influencerId?: string;
  sourceCode?: string;
  productPlan?: string;
  platforms?: MarketplacePlatform[];
  tracks?: MarketplacePlatform[];
  platformScope?: "single" | "all";
};

export function gstRateForStatus(gstStatus?: string): number | undefined {
  if (!gstStatus || gstStatus === "NO") return 0;
  if (
    gstStatus === "YES" ||
    gstStatus === "APPLIED" ||
    gstStatus === "APPLIED_THROUGH_US"
  ) {
    return 18;
  }
  return undefined;
}

export function buildAfterSalesIdempotencyKey(
  lmsLeadId: string,
  conversionDate: Date | string | undefined,
): string {
  const at =
    conversionDate != null
      ? new Date(conversionDate).toISOString()
      : new Date().toISOString();
  return `${lmsLeadId}:${at}`;
}

export function buildConvertedPayloadFromLead(input: {
  lmsLeadId: string;
  lmsSaleId?: string;
  conversionDate?: Date;
  name?: string;
  mobile?: string;
  email?: string;
  state?: string;
  city?: string;
  address?: string;
  pincode?: string;
  gstStatus?: GstStatus | string;
  gstin?: string;
  companyName?: string;
  platformScope?: string;
  saleAmount?: number;
  amountPaid?: number;
  saleDate?: Date | string;
  salesExecutiveId?: string;
  influencerId?: string;
  sourceCode?: string;
  productPlan?: string;
  platforms?: MarketplacePlatform[];
}): AfterSalesConvertedPayload {
  const saleAmount = Number(input.saleAmount ?? 0);
  const amountPaid =
    input.amountPaid == null || Number.isNaN(Number(input.amountPaid))
      ? saleAmount
      : Number(input.amountPaid);
  const platforms = input.platforms ?? [];
  return {
    idempotencyKey: buildAfterSalesIdempotencyKey(
      input.lmsLeadId,
      input.conversionDate ?? input.saleDate,
    ),
    lmsLeadId: input.lmsLeadId,
    lmsSaleId: input.lmsSaleId,
    name: input.name,
    mobile: input.mobile,
    email: input.email,
    state: input.state,
    city: input.city,
    address: input.address,
    pincode: input.pincode,
    gstStatus: input.gstStatus,
    gstin: input.gstin,
    companyName: input.companyName,
    gstRate: gstRateForStatus(input.gstStatus),
    saleAmount,
    amountPaid,
    saleDate: input.saleDate,
    salesExecutiveId: input.salesExecutiveId,
    influencerId: input.influencerId,
    sourceCode: input.sourceCode,
    productPlan: input.productPlan,
    platforms,
    tracks: platformsToTracks(platforms),
    platformScope:
      input.platformScope === "all" || input.platformScope === "single"
        ? input.platformScope
        : platforms.length === 3
          ? "all"
          : platforms.length === 1
            ? "single"
            : undefined,
  };
}
