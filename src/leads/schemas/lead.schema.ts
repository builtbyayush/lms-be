import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { Document, Types } from "mongoose";
import {
  CONVERSION_PRODUCT_PLANS,
  MARKETPLACE_PLATFORMS,
  PLATFORM_SCOPES,
} from "../../common/conversion-options";
import { LeadNoteEntry } from "../lead-notes.util";

export type LeadDocument = Lead & Document;

@Schema({ timestamps: true })
export class Lead {
  @Prop({ required: false })
  name?: string;

  @Prop({ required: true, unique: true })
  mobile: string;

  @Prop({ required: false })
  state?: string;

  @Prop({ required: false })
  city?: string;

  @Prop({ required: false })
  address?: string;

  @Prop({ required: false })
  pincode?: string;

  @Prop({ required: false })
  email?: string;

  @Prop({ required: false })
  gstin?: string;

  @Prop({ required: false })
  companyName?: string;

  @Prop({ type: Types.ObjectId, ref: "Influencer", required: false })
  influencerId?: Types.ObjectId;

  @Prop({ required: false })
  sourceCode?: string;

  @Prop({ type: Types.ObjectId, ref: "User", required: true })
  createdBy: Types.ObjectId;

  // Latest interaction snapshot (optional, can be set on create or updated when interaction is added)
  @Prop({
    required: false,
    enum: ["CONNECTED", "NOT_CONNECTED", "BUSY", "WRONG", "WRONG_NUMBER"],
  })
  callStatus?:
    | "CONNECTED"
    | "NOT_CONNECTED"
    | "BUSY"
    | "WRONG"
    | "WRONG_NUMBER";

  @Prop({ required: false, min: 1, max: 5 })
  rating?: number;

  @Prop({ required: false })
  notes?: string;

  /** Append-only follow-up notes. `notes` stays the latest snapshot for lists. */
  @Prop({
    type: [
      {
        text: { type: String, required: true },
        createdAt: { type: Date, required: true },
        createdBy: { type: Types.ObjectId, ref: "User", required: false },
      },
    ],
    default: undefined,
  })
  notesHistory?: LeadNoteEntry[];

  @Prop({ required: false })
  followUpDate?: Date;

  /** Manual count of contact / follow-up attempts (employee updates on edit). */
  @Prop({ default: 0, min: 0 })
  contactAttempts?: number;

  @Prop({ default: false })
  converted: boolean;

  /** Set once when the lead first becomes converted; used for month-wise conversion reporting (immutable after set). */
  @Prop({ required: false })
  conversionDate?: Date;

  /** GST status: YES | NO | APPLIED | APPLIED_THROUGH_US. Legacy gstCustomer (boolean) kept for backward compat. */
  @Prop({
    required: false,
    enum: ["YES", "NO", "APPLIED", "APPLIED_THROUGH_US"],
    default: "NO",
  })
  gstStatus?: "YES" | "NO" | "APPLIED" | "APPLIED_THROUGH_US";

  @Prop({ required: false })
  gstCustomer?: boolean; // deprecated, use gstStatus

  @Prop({ type: Number, required: false })
  salesAmount?: number | null;

  /** Cash collected so far. Independent of salesAmount (installments). */
  @Prop({ type: Number, required: false, min: 0 })
  amountPaid?: number | null;

  /** Whether payment-related information has been shared with the lead */
  @Prop({ default: false })
  paymentInfoShared?: boolean;

  /** Product / plan selected at conversion (synced to After Sales). */
  @Prop({
    type: String,
    required: false,
    enum: CONVERSION_PRODUCT_PLANS,
  })
  conversionProductPlan?: (typeof CONVERSION_PRODUCT_PLANS)[number];

  /** Marketplace platforms the client needs on After Sales (Amazon, Flipkart, Meesho). */
  @Prop({
    type: [String],
    enum: MARKETPLACE_PLATFORMS,
    default: undefined,
  })
  marketplacePlatforms?: (typeof MARKETPLACE_PLATFORMS)[number][];

  /** single = one marketplace; all = Amazon + Flipkart + Meesho. */
  @Prop({
    type: String,
    required: false,
    enum: PLATFORM_SCOPES,
  })
  platformScope?: (typeof PLATFORM_SCOPES)[number];

  @Prop({
    required: false,
    enum: ["pending", "synced", "failed", "skipped"],
  })
  afterSalesSyncStatus?: "pending" | "synced" | "failed" | "skipped";

  @Prop({ required: false })
  afterSalesSyncError?: string;

  @Prop({ required: false })
  afterSalesLastSyncAt?: Date;

  @Prop({ required: false })
  afterSalesIdempotencyKey?: string;

  createdAt?: Date;
  updatedAt?: Date;
}

export const LeadSchema = SchemaFactory.createForClass(Lead);
