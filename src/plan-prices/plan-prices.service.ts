import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import {
  CONVERSION_PRODUCT_PLANS,
  CONVERSION_PRODUCT_PLAN_LABELS,
  ConversionProductPlan,
} from "../common/conversion-options";
import { PlanPrice, PlanPriceDocument } from "./schemas/plan-price.schema";

export type ProductPlanOption = {
  id: ConversionProductPlan;
  label: string;
  price: number;
};

@Injectable()
export class PlanPricesService {
  constructor(
    @InjectModel(PlanPrice.name)
    private planPriceModel: Model<PlanPriceDocument>,
  ) {}

  async listOptions(): Promise<ProductPlanOption[]> {
    const rows = await this.planPriceModel.find().exec();
    const byPlan = new Map(rows.map((row) => [row.plan, Number(row.price) || 0]));
    return CONVERSION_PRODUCT_PLANS.map((id) => ({
      id,
      label: CONVERSION_PRODUCT_PLAN_LABELS[id],
      price: byPlan.get(id) ?? 0,
    }));
  }

  async upsertMany(
    prices: { plan: ConversionProductPlan; price: number }[],
  ): Promise<ProductPlanOption[]> {
    for (const item of prices) {
      await this.planPriceModel
        .updateOne(
          { plan: item.plan },
          { $set: { plan: item.plan, price: Number(item.price) } },
          { upsert: true },
        )
        .exec();
    }
    return this.listOptions();
  }
}
