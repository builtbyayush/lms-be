import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { Document, Types } from "mongoose";

export type SaleDocument = Sale & Document;

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class Sale {
  @Prop({ type: Types.ObjectId, ref: "Lead", required: true, unique: true })
  leadId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: "User", required: true })
  salesExecutiveId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: "Influencer", required: true })
  influencerId: Types.ObjectId;

  @Prop({ required: true })
  sourceCode: string;

  @Prop({ required: true })
  saleAmount: number;

  /** Collected amount; may be less than saleAmount until the balance is paid. */
  @Prop({ required: false, min: 0, default: 0 })
  amountPaid?: number;

  @Prop({ required: false, enum: ["APPLIED", "APPLIED_THROUGH_US", "YES", "NO"] })
  gstStatus?: "APPLIED" | "APPLIED_THROUGH_US" | "YES" | "NO";

  @Prop({ required: false })
  gstCustomer?: boolean; // deprecated, use gstStatus

  @Prop({ required: true, default: Date.now })
  saleDate: Date;

  createdAt?: Date;
}

export const SaleSchema = SchemaFactory.createForClass(Sale);
