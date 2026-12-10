import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createHmac } from "crypto";
import { AfterSalesConvertedPayload } from "./after-sales-payload.util";

export type AfterSalesEvent = "client.converted" | "client.rolled_back";

export type AfterSalesWebhookResult =
  | { ok: true; status: number; skipped?: false }
  | { ok: false; status?: number; error: string; skipped?: false }
  | { ok: true; skipped: true; reason: string };

@Injectable()
export class AfterSalesWebhookService {
  private readonly logger = new Logger(AfterSalesWebhookService.name);

  constructor(private readonly configService: ConfigService) {}

  async emitConverted(
    payload: AfterSalesConvertedPayload,
  ): Promise<AfterSalesWebhookResult> {
    return this.post("client.converted", payload);
  }

  async emitRolledBack(lmsLeadId: string): Promise<AfterSalesWebhookResult> {
    return this.post("client.rolled_back", { lmsLeadId });
  }

  /** Returns the exact JSON body string that would be POSTed (for logging / support). */
  buildConvertedBodyString(payload: AfterSalesConvertedPayload): string {
    return JSON.stringify({
      event: "client.converted",
      occurredAt: new Date().toISOString(),
      ...payload,
    });
  }

  private async post(
    event: AfterSalesEvent,
    payload: Record<string, unknown>,
  ): Promise<AfterSalesWebhookResult> {
    const url =
      this.configService.get<string>("AFTER_SALES_WEBHOOK_URL") ||
      process.env.AFTER_SALES_WEBHOOK_URL;
    const secret =
      this.configService.get<string>("AFTER_SALES_WEBHOOK_SECRET") ||
      process.env.AFTER_SALES_WEBHOOK_SECRET;

    if (!url || !secret) {
      this.logger.warn("After Sales webhook skipped: URL or secret not configured");
      return {
        ok: true,
        skipped: true,
        reason: "After Sales webhook URL or secret not configured",
      };
    }

    const body = JSON.stringify({
      event,
      occurredAt: new Date().toISOString(),
      ...payload,
    });
    const signature = `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;

    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-aftersales-signature": signature,
            "x-idempotency-key":
              typeof payload.idempotencyKey === "string"
                ? payload.idempotencyKey
                : "",
          },
          body,
        });
        if (res.ok) {
          return { ok: true, status: res.status };
        }
        const text = await res.text().catch(() => "");
        const retryable = res.status >= 500 || res.status === 429;
        if (!retryable || attempt === maxAttempts) {
          this.logger.error(
            `After Sales ${event} failed: ${res.status} ${text}`,
          );
          return {
            ok: false,
            status: res.status,
            error: text || `HTTP ${res.status}`,
          };
        }
        this.logger.warn(
          `After Sales ${event} attempt ${attempt} failed (${res.status}), retrying…`,
        );
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Unknown request error";
        if (attempt === maxAttempts) {
          this.logger.error(`After Sales ${event} request error`, error as Error);
          return { ok: false, error: message };
        }
        this.logger.warn(
          `After Sales ${event} attempt ${attempt} error: ${message}, retrying…`,
        );
      }
      await new Promise((r) => setTimeout(r, attempt * 400));
    }
    return { ok: false, error: "After Sales webhook failed after retries" };
  }
}