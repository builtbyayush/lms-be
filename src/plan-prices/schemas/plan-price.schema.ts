import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { Document } from "mongoose";
import {
  CONVERSION_PRODUCT_PLANS,
  ConversionProductPlan,
} from "../../common/conversion-options";

export type PlanPriceDocument = PlanPrice & Document;

@Schema({ timestamps: true })
export class PlanPrice {
  @Prop({ type: String, required: true, unique: true, enum: CONVERSION_PRODUCT_PLANS })
  plan: ConversionProductPlan;

  @Prop({ required: true, min: 0, default: 0 })
  price: number;
}

export const PlanPriceSchema = SchemaFactory.createForClass(PlanPrice);
