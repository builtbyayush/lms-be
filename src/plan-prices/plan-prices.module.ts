import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { PlanPrice, PlanPriceSchema } from "./schemas/plan-price.schema";
import { PlanPricesService } from "./plan-prices.service";

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: PlanPrice.name, schema: PlanPriceSchema },
    ]),
  ],
  providers: [PlanPricesService],
  exports: [PlanPricesService],
})
export class PlanPricesModule {}
