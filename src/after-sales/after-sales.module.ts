import { Module } from "@nestjs/common";
import { AfterSalesWebhookService } from "./after-sales-webhook.service";

@Module({
  providers: [AfterSalesWebhookService],
  exports: [AfterSalesWebhookService],
})
export class AfterSalesModule {}
