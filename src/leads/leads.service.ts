import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { Lead, LeadDocument } from "./schemas/lead.schema";
import { CreateLeadDto } from "./dto/create-lead.dto";
import { UpdateLeadDto } from "./dto/update-lead.dto";
import { Types } from "mongoose";
import { buildFilter } from "../common/utils/build-filter";
import { Sale, SaleDocument } from "../sales/schemas/sale.schema";
import { User, UserDocument } from "../users/schemas/user.schema";
import {
  LeadContactAttempt,
  LeadContactAttemptDocument,
} from "./schemas/lead-contact-attempt.schema";
import { contactAttemptDayKey } from "./contact-attempt-day.util";
import { AfterSalesWebhookService } from "../after-sales/after-sales-webhook.service";
import { buildConvertedPayloadFromLead } from "../after-sales/after-sales-payload.util";
import {
  MARKETPLACE_PLATFORMS,
  MarketplacePlatform,
} from "../common/conversion-options";
import { assertConversionDetails } from "./conversion-details.util";
import { appendLeadNote, seedNotesHistory } from "./lead-notes.util";

/** Normalize mobile to last 10 digits for duplicate check (handles +91, 91, 0 prefix etc) */
function normalizeMobile(mobile: string): string {
  const digits = (mobile || "").replace(/\D/g, "");
  return digits.slice(-10);
}

/** Allowlist of filterable keys for leads (generic filter). Add a key here to allow filtering by that field. */
export const LEAD_FILTER_ALLOWLIST: Record<
  string,
  "string" | "objectId" | "boolean" | "number" | "stringExact"
> = {
  name: "string",
  mobile: "string",
  state: "string",
  city: "string",
  address: "string",
  pincode: "string",
  email: "string",
  influencerId: "objectId",
  sourceCode: "string",
  callStatus: "stringExact",
  converted: "boolean",
  gstStatus: "stringExact",
  paymentInfoShared: "boolean",
  rating: "number",
  contactAttempts: "number",
  createdBy: "objectId",
};

@Injectable()
export class LeadsService {
  constructor(
    @InjectModel(Lead.name) private leadModel: Model<LeadDocument>,
    @InjectModel(Sale.name) private saleModel: Model<SaleDocument>,
    @InjectModel(LeadContactAttempt.name)
    private contactAttemptModel: Model<LeadContactAttemptDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private afterSalesWebhookService: AfterSalesWebhookService,
  ) {}

  private otherOwnerDuplicateMessage(ownerName?: string): string {
    if (ownerName) {
      return `This mobile number is already being worked on by ${ownerName}. You cannot create a duplicate.`;
    }
    return "A lead with this mobile number already exists and is managed by another team member. You cannot create a duplicate.";
  }

  private async resolveOwnerName(ownerId: string): Promise<string | undefined> {
    if (!ownerId || !Types.ObjectId.isValid(ownerId)) return undefined;
    const user = await this.userModel
      .findById(ownerId)
      .select("name")
      .lean()
      .exec();
    const name = String((user as { name?: string } | null)?.name ?? "").trim();
    return name || undefined;
  }

  async createOrFind(
    createLeadDto: CreateLeadDto,
    createdBy: string,
  ): Promise<LeadDocument> {
    const inputNormalized = normalizeMobile(createLeadDto.mobile);
    if (inputNormalized.length < 10) {
      throw new ConflictException({
        message: "Invalid mobile number",
      });
    }

    // Check for duplicate - try common formats (9876543210, +919876543210, 919876543210, 09876543210)
    const variants = [
      inputNormalized,
      `+91${inputNormalized}`,
      `91${inputNormalized}`,
      `0${inputNormalized}`,
      createLeadDto.mobile,
    ].filter((v, i, a) => a.indexOf(v) === i);

    const checkExisting = async (existing: LeadDocument | null) => {
      if (!existing) return;
      const isSameOwner =
        String((existing as any).createdBy) === String(createdBy);
      if (isSameOwner) {
        throw new ConflictException({
          message: "Lead already exists - redirecting to edit",
          leadId: String(existing._id),
        });
      }
      const ownerName = await this.resolveOwnerName(
        String((existing as any).createdBy ?? ""),
      );
      throw new ConflictException({
        message: this.otherOwnerDuplicateMessage(ownerName),
        ownerName,
      });
    };

    for (const v of variants) {
      const existing = await this.leadModel.findOne({ mobile: v }).exec();
      await checkExisting(existing);
    }

    // Also check via regex for any mobile ending with these 10 digits (catches stored format variations)
    const existingByRegex = await this.leadModel
      .findOne({
        mobile: new RegExp(
          `${inputNormalized.replace(/([.*+?^${}()|[\]\\])/g, "\\$1")}\\s*$`,
        ),
      })
      .exec();
    await checkExisting(existingByRegex);

    // Create new lead (mobile + followUpDate required; other fields optional)
    const payload: Record<string, unknown> = {
      mobile: createLeadDto.mobile,
      createdBy: new Types.ObjectId(createdBy),
      followUpDate: new Date(createLeadDto.followUpDate),
    };
    if (createLeadDto.influencerId) {
      payload.influencerId = new Types.ObjectId(createLeadDto.influencerId);
    }
    [
      "name",
      "state",
      "city",
      "address",
      "pincode",
      "email",
      "sourceCode",
      "callStatus",
      "rating",
      "notes",
      "converted",
      "gstStatus",
      "salesAmount",
      "amountPaid",
      "paymentInfoShared",
      "conversionProductPlan",
      "marketplacePlatforms",
      "platformScope",
      "gstin",
      "companyName",
    ].forEach((key) => {
      const v = (createLeadDto as any)[key];
      if (v !== undefined && v !== null) payload[key] = v;
    });
    const firstNote = appendLeadNote({
      history: [],
      currentNotes: "",
      nextNotes: createLeadDto.notes,
      createdBy,
    });
    payload.notes = firstNote.notes;
    payload.notesHistory = firstNote.notesHistory.length
      ? firstNote.notesHistory
      : seedNotesHistory(createLeadDto.notes, new Date(), createdBy);
    if ((createLeadDto as any).converted === true) {
      const details = assertConversionDetails({
        email: payload.email,
        gstStatus: payload.gstStatus ?? "NO",
        gstin: payload.gstin,
        address: payload.address,
        city: payload.city,
        state: payload.state,
        pincode: payload.pincode,
        salesAmount: payload.salesAmount,
        amountPaid: payload.amountPaid,
        conversionProductPlan: payload.conversionProductPlan,
        marketplacePlatforms: payload.marketplacePlatforms,
        platformScope: payload.platformScope,
      });
      Object.assign(payload, details, { conversionDate: new Date() });
    }
    const created = await this.leadModel.create(payload);
    if ((createLeadDto as { converted?: boolean }).converted === true) {
      return this.pushAfterSalesConversion(created);
    }
    return created;
  }

  async update(
    id: string,
    updateLeadDto: UpdateLeadDto,
    actorId?: string,
  ): Promise<LeadDocument | null> {
    const existing = await this.leadModel.findById(id).exec();
    if (!existing) return null;

    const update: Record<string, unknown> = {};
    const {
      influencerId,
      name,
      state,
      city,
      address,
      pincode,
      email,
      sourceCode,
      callStatus,
      rating,
      notes,
      followUpDate,
      converted,
      gstStatus,
      salesAmount,
      mobile,
      paymentInfoShared,
      conversionProductPlan,
      marketplacePlatforms,
      amountPaid,
      platformScope,
      gstin,
      companyName,
    } = updateLeadDto as UpdateLeadDto & {
      platformScope?: string;
      gstin?: string;
      companyName?: string;
    };

    const effectiveConverted =
      converted !== undefined ? converted : existing.converted === true;
    let conversionDetails: ReturnType<typeof assertConversionDetails> | null =
      null;
    if (effectiveConverted) {
      const nextSale =
        salesAmount !== undefined
          ? Number(salesAmount ?? 0)
          : Number((existing as { salesAmount?: number }).salesAmount ?? 0);
      const storedPaid = (existing as { amountPaid?: number | null })
        .amountPaid;
      const nextPaid =
        amountPaid !== undefined
          ? Number(amountPaid ?? 0)
          : storedPaid == null
            ? nextSale
            : Number(storedPaid);
      conversionDetails = assertConversionDetails({
        email: email !== undefined ? email : existing.email,
        gstStatus:
          gstStatus !== undefined ? gstStatus : (existing.gstStatus ?? "NO"),
        gstin:
          gstin !== undefined ? gstin : (existing as { gstin?: string }).gstin,
        address: address !== undefined ? address : existing.address,
        city: city !== undefined ? city : existing.city,
        state: state !== undefined ? state : existing.state,
        pincode: pincode !== undefined ? pincode : existing.pincode,
        salesAmount: nextSale,
        amountPaid: nextPaid,
        conversionProductPlan:
          conversionProductPlan ?? existing.conversionProductPlan,
        marketplacePlatforms:
          marketplacePlatforms ?? existing.marketplacePlatforms ?? [],
        platformScope:
          platformScope ??
          (existing as { platformScope?: string }).platformScope,
      });
    }

    if (mobile !== undefined) update.mobile = mobile;
    if (influencerId) update.influencerId = new Types.ObjectId(influencerId);
    if (name !== undefined) update.name = name;
    if (state !== undefined) update.state = state;
    if (city !== undefined) update.city = city;
    if (address !== undefined) update.address = address;
    if (pincode !== undefined) update.pincode = pincode;
    if (email !== undefined) update.email = email;
    if (sourceCode !== undefined) update.sourceCode = sourceCode;
    if (callStatus !== undefined) update.callStatus = callStatus;
    if (rating !== undefined) update.rating = rating;
    if (notes !== undefined) {
      const appended = appendLeadNote({
        history: (existing as { notesHistory?: unknown })
          .notesHistory as undefined,
        currentNotes: existing.notes,
        nextNotes: notes,
        createdAt: existing.createdAt,
        createdBy: actorId ?? existing.createdBy,
      });
      if (
        appended.appended ||
        !(existing as { notesHistory?: unknown[] }).notesHistory?.length
      ) {
        update.notes = appended.notes;
        update.notesHistory = appended.notesHistory;
      }
    }
    if (followUpDate !== undefined) {
      if (!followUpDate) {
        throw new BadRequestException("Follow-up date cannot be removed");
      }
      update.followUpDate = new Date(followUpDate);
    }
    if (converted !== undefined) {
      update.converted = converted;
      if (converted === true && !existing.conversionDate) {
        update.conversionDate = new Date();
      }
    }
    if (gstStatus !== undefined) update.gstStatus = gstStatus;
    if (salesAmount !== undefined) update.salesAmount = salesAmount;
    if (amountPaid !== undefined) update.amountPaid = amountPaid;
    if (paymentInfoShared !== undefined)
      update.paymentInfoShared = paymentInfoShared;
    if (conversionProductPlan !== undefined) {
      update.conversionProductPlan = conversionProductPlan;
    }
    if (marketplacePlatforms !== undefined) {
      update.marketplacePlatforms = marketplacePlatforms;
    }
    if (platformScope !== undefined) update.platformScope = platformScope;
    if (gstin !== undefined) update.gstin = gstin;
    if (companyName !== undefined) update.companyName = companyName;
    if (conversionDetails) {
      Object.assign(update, conversionDetails);
    }

    const mongoUpdate: Record<string, unknown> = {};
    if (Object.keys(update).length) mongoUpdate.$set = update;
    if (converted === false) {
      mongoUpdate.$unset = {
        conversionDate: 1,
        conversionProductPlan: 1,
        marketplacePlatforms: 1,
        platformScope: 1,
        amountPaid: 1,
        afterSalesSyncStatus: 1,
        afterSalesSyncError: 1,
        afterSalesLastSyncAt: 1,
        afterSalesIdempotencyKey: 1,
      };
    }

    if (!Object.keys(mongoUpdate).length) {
      return existing;
    }

    let updated = await this.leadModel
      .findByIdAndUpdate(id, mongoUpdate, { new: true })
      .exec();

    if (updated) {
      await this.syncLinkedSaleAfterLeadUpdate(id, updateLeadDto);
      if (converted === false) {
        await this.afterSalesWebhookService.emitRolledBack(id);
      } else if (converted === true && existing.converted !== true) {
        const syncedLead = await this.pushAfterSalesConversion(updated);
        if (syncedLead) updated = syncedLead as typeof updated;
      } else if (
        updated.converted &&
        (amountPaid !== undefined || salesAmount !== undefined)
      ) {
        const syncedLead = await this.pushAfterSalesConversion(updated);
        if (syncedLead) updated = syncedLead as typeof updated;
      }
    }
    return updated;
  }

  async retryAfterSalesSync(leadId: string): Promise<LeadDocument | null> {
    const lead = await this.leadModel.findById(leadId).exec();
    if (!lead) return null;
    if (!lead.converted) {
      throw new BadRequestException("Lead is not converted");
    }
    if (!lead.conversionProductPlan || !lead.marketplacePlatforms?.length) {
      throw new BadRequestException(
        "Conversion product/plan and platforms must be set before syncing to After Sales.",
      );
    }
    return this.pushAfterSalesConversion(lead);
  }

  private async pushAfterSalesConversion(
    lead: LeadDocument,
  ): Promise<LeadDocument> {
    const oid = (lead as { _id?: unknown })._id;
    const leadId = String(oid ?? "");
    const sale = oid
      ? await this.saleModel.findOne({ leadId: oid }).exec()
      : null;
    const saleDate =
      (lead as { conversionDate?: Date }).conversionDate ??
      (sale as { saleDate?: Date } | null)?.saleDate ??
      new Date();
    const platforms = (lead.marketplacePlatforms ?? []).filter((p) =>
      (MARKETPLACE_PLATFORMS as readonly string[]).includes(p),
    ) as MarketplacePlatform[];

    const payload = buildConvertedPayloadFromLead({
      lmsLeadId: leadId,
      lmsSaleId: sale
        ? String((sale as { _id?: unknown })._id ?? "")
        : undefined,
      conversionDate: (lead as { conversionDate?: Date }).conversionDate,
      name: (lead as { name?: string }).name,
      mobile: (lead as { mobile?: string }).mobile,
      email: (lead as { email?: string }).email,
      state: (lead as { state?: string }).state,
      city: (lead as { city?: string }).city,
      address: (lead as { address?: string }).address,
      pincode: (lead as { pincode?: string }).pincode,
      gstStatus: (lead as { gstStatus?: string }).gstStatus,
      gstin: (lead as { gstin?: string }).gstin,
      companyName: (lead as { companyName?: string }).companyName,
      platformScope: (lead as { platformScope?: string }).platformScope,
      saleAmount: Number(
        (sale as { saleAmount?: number } | null)?.saleAmount ??
          (lead as { salesAmount?: number }).salesAmount ??
          0,
      ),
      amountPaid:
        (lead as { amountPaid?: number | null }).amountPaid ??
        (sale as { amountPaid?: number | null } | null)?.amountPaid,
      saleDate,
      salesExecutiveId: (lead as { createdBy?: unknown }).createdBy
        ? String((lead as { createdBy: unknown }).createdBy)
        : undefined,
      influencerId: (lead as { influencerId?: unknown }).influencerId
        ? String((lead as { influencerId: unknown }).influencerId)
        : "",
      sourceCode: (lead as { sourceCode?: string }).sourceCode,
      productPlan: lead.conversionProductPlan,
      platforms,
    });

    await this.leadModel
      .updateOne(
        { _id: oid },
        {
          $set: {
            afterSalesSyncStatus: "pending",
            afterSalesIdempotencyKey: payload.idempotencyKey,
          },
          $unset: { afterSalesSyncError: 1 },
        },
      )
      .exec();

    const result = await this.afterSalesWebhookService.emitConverted(payload);
    const now = new Date();
    let afterSalesSyncStatus: "synced" | "failed" | "skipped" = "failed";
    let afterSalesSyncError: string | undefined;

    if ("skipped" in result && result.skipped) {
      afterSalesSyncStatus = "skipped";
      afterSalesSyncError = result.reason;
    } else if (result.ok) {
      afterSalesSyncStatus = "synced";
      afterSalesSyncError = undefined;
    } else {
      afterSalesSyncStatus = "failed";
      afterSalesSyncError = "error" in result ? result.error : "Sync failed";
    }

    const syncUpdate: Record<string, unknown> = {
      $set: {
        afterSalesSyncStatus,
        afterSalesLastSyncAt: now,
        afterSalesIdempotencyKey: payload.idempotencyKey,
      },
    };
    if (afterSalesSyncError) {
      (syncUpdate.$set as Record<string, unknown>).afterSalesSyncError =
        afterSalesSyncError;
    } else {
      syncUpdate.$unset = { afterSalesSyncError: 1 };
    }

    const synced = await this.leadModel
      .findByIdAndUpdate(leadId, syncUpdate, { new: true })
      .exec();
    return (synced ?? lead) as LeadDocument;
  }

  /**
   * Keeps the Sale collection aligned with Lead when amount/GST/conversion/influencer fields change.
   * Dashboard revenue and GST metrics aggregate Sale documents.
   */
  private async syncLinkedSaleAfterLeadUpdate(
    leadId: string,
    dto: UpdateLeadDto,
  ): Promise<void> {
    const oid = new Types.ObjectId(leadId);

    if (dto.converted === false) {
      await this.saleModel.deleteMany({ leadId: oid }).exec();
      return;
    }

    const sale = await this.saleModel.findOne({ leadId: oid }).exec();
    if (!sale) return;

    const saleUpdate: Record<string, unknown> = {};
    if (dto.salesAmount !== undefined) {
      saleUpdate.saleAmount =
        dto.salesAmount == null ? 0 : Number(dto.salesAmount);
    }
    if (dto.amountPaid !== undefined) {
      saleUpdate.amountPaid =
        dto.amountPaid == null ? 0 : Number(dto.amountPaid);
    }
    if (dto.gstStatus !== undefined) {
      saleUpdate.gstStatus = dto.gstStatus;
    }
    if (dto.influencerId) {
      saleUpdate.influencerId = new Types.ObjectId(dto.influencerId);
    }
    if (dto.sourceCode !== undefined) {
      saleUpdate.sourceCode = dto.sourceCode;
    }

    if (Object.keys(saleUpdate).length) {
      await this.saleModel
        .updateOne({ _id: sale._id }, { $set: saleUpdate })
        .exec();
    }
  }

  async remove(id: string): Promise<LeadDocument | null> {
    const oid = new Types.ObjectId(id);
    await this.saleModel.deleteMany({ leadId: oid }).exec();
    await this.contactAttemptModel.deleteMany({ leadId: oid }).exec();
    return this.leadModel.findByIdAndDelete(id).exec();
  }

  async removeMany(ids: string[]): Promise<{ deletedCount: number }> {
    const unique = [
      ...new Set(ids.map((id) => String(id).trim()).filter(Boolean)),
    ];
    if (!unique.length) return { deletedCount: 0 };
    const oids = unique.map((id) => new Types.ObjectId(id));
    await this.saleModel.deleteMany({ leadId: { $in: oids } }).exec();
    await this.contactAttemptModel.deleteMany({ leadId: { $in: oids } }).exec();
    const result = await this.leadModel
      .deleteMany({ _id: { $in: oids } })
      .exec();
    return { deletedCount: result.deletedCount ?? 0 };
  }

  async findByMobile(mobile: string): Promise<LeadDocument | null> {
    return this.findByMobileFlexible(mobile);
  }

  /** Duplicate check for add-lead UI (does not expose other reps' lead details). */
  async checkMobileForCreate(
    mobile: string,
    userId: string,
    role: string,
  ): Promise<{
    status: "available" | "owned_by_self" | "owned_by_other";
    leadId?: string;
    leadName?: string;
    ownerName?: string;
  }> {
    const existing = await this.findByMobileFlexible(mobile);
    if (!existing) {
      return { status: "available" };
    }
    const ownerId = String((existing as any).createdBy ?? "");
    const isOwner = ownerId === String(userId);
    const leadId = String(existing._id);
    const leadName = String((existing as any).name ?? "").trim() || undefined;
    const ownerName = await this.resolveOwnerName(ownerId);

    if (role === "ADMIN") {
      return {
        status: isOwner ? "owned_by_self" : "owned_by_other",
        leadId,
        leadName,
        ownerName,
      };
    }
    if (isOwner) {
      return { status: "owned_by_self", leadId, leadName, ownerName };
    }
    return { status: "owned_by_other", ownerName };
  }

  /** Match stored mobile across format variants (same rules as duplicate check on create). */
  async findByMobileFlexible(mobile: string): Promise<LeadDocument | null> {
    const inputNormalized = normalizeMobile(mobile);
    if (inputNormalized.length < 10) {
      return null;
    }
    const variants = [
      inputNormalized,
      `+91${inputNormalized}`,
      `91${inputNormalized}`,
      `0${inputNormalized}`,
      mobile,
    ].filter((v, i, a) => a.indexOf(v) === i);

    for (const v of variants) {
      const existing = await this.leadModel.findOne({ mobile: v }).exec();
      if (existing) return existing;
    }

    const existingByRegex = await this.leadModel
      .findOne({
        mobile: new RegExp(
          `${inputNormalized.replace(/([.*+?^${}()|[\]\\])/g, "\\$1")}\\s*$`,
        ),
      })
      .exec();
    return existingByRegex;
  }

  async findOne(id: string): Promise<LeadDocument | null> {
    return this.leadModel.findById(id).exec();
  }

  async findAll(opts?: {
    skip?: number;
    limit?: number;
    sort?: Record<string, 1 | -1>;
    /** Generic filter: only keys in LEAD_FILTER_ALLOWLIST are applied. */
    filter?: Record<string, string>;
    /** When set (e.g. for non-admin), restricts results to leads created by this user ID. Takes precedence over filter.createdBy. */
    createdByFilter?: string | null;
  }): Promise<LeadDocument[]> {
    const baseFilter =
      opts?.filter && Object.keys(opts.filter).length
        ? buildFilter(opts.filter, LEAD_FILTER_ALLOWLIST)
        : {};
    const mongoFilter = { ...baseFilter };
    if (opts?.createdByFilter && Types.ObjectId.isValid(opts.createdByFilter)) {
      mongoFilter.createdBy = new Types.ObjectId(opts.createdByFilter);
    } else if (opts?.createdByFilter === null) {
      // Admin requesting all leads: do not filter by createdBy even if it leaked into query params
      delete mongoFilter.createdBy;
    }
    let q = this.leadModel.find(mongoFilter);
    if (opts?.sort && Object.keys(opts.sort).length) {
      q = q.sort(opts.sort);
    } else {
      q = q.sort({ createdAt: -1 });
    }
    if (opts?.skip != null) q = q.skip(opts.skip);
    if (opts?.limit != null && opts.limit > 0) q = q.limit(opts.limit);
    return q.exec();
  }

  /**
   * Update lead with latest interaction snapshot (callStatus, rating, notes, followUpDate, converted, gstStatus).
   * Keeps Lead document in sync when a LeadInteraction is created.
   */
  async updateSnapshot(
    leadId: string,
    snapshot: {
      callStatus?:
        | "CONNECTED"
        | "NOT_CONNECTED"
        | "BUSY"
        | "WRONG"
        | "WRONG_NUMBER";
      rating?: number;
      notes?: string;
      followUpDate?: Date | null;
      converted?: boolean;
      /** When converted becomes true, stamps conversionDate if not already set */
      conversionAt?: Date;
      gstStatus?: "APPLIED" | "APPLIED_THROUGH_US" | "YES" | "NO";
    },
  ): Promise<LeadDocument | null> {
    const existing = await this.leadModel.findById(leadId).exec();
    const toSet: Record<string, unknown> = {};
    if (snapshot.callStatus !== undefined)
      toSet.callStatus = snapshot.callStatus;
    if (snapshot.rating !== undefined) toSet.rating = snapshot.rating;
    if (snapshot.notes !== undefined) {
      const appended = appendLeadNote({
        history: (existing as { notesHistory?: unknown } | null)
          ?.notesHistory as undefined,
        currentNotes: existing?.notes,
        nextNotes: snapshot.notes,
        createdAt: existing?.createdAt,
        createdBy: existing?.createdBy,
      });
      toSet.notes = appended.notes;
      toSet.notesHistory = appended.notesHistory;
    }
    if (snapshot.followUpDate !== undefined)
      toSet.followUpDate = snapshot.followUpDate;
    if (snapshot.converted !== undefined) toSet.converted = snapshot.converted;
    if (snapshot.gstStatus !== undefined) toSet.gstStatus = snapshot.gstStatus;
    if (snapshot.converted === true && existing && !existing.conversionDate) {
      toSet.conversionDate = snapshot.conversionAt ?? new Date();
    }
    const mongoUpdate: Record<string, unknown> = { $set: toSet };
    return this.leadModel
      .findByIdAndUpdate(leadId, mongoUpdate, { new: true })
      .exec();
  }

  /**
   * Update lead when converted to sale (converted = true, salesAmount set).
   */
  async updateConversion(
    leadId: string,
    converted: boolean,
    salesAmount: number | null,
    conversionAt?: Date,
  ): Promise<LeadDocument | null> {
    const existing = await this.leadModel.findById(leadId).exec();
    const at = conversionAt ?? new Date();
    const set: Record<string, unknown> = { converted, salesAmount };
    if (converted === true && !existing?.conversionDate) {
      set.conversionDate = at;
    }
    if (!converted) {
      return this.leadModel
        .findByIdAndUpdate(
          leadId,
          { $set: { converted, salesAmount }, $unset: { conversionDate: 1 } },
          { new: true },
        )
        .exec();
    }
    return this.leadModel
      .findByIdAndUpdate(leadId, { $set: set }, { new: true })
      .exec();
  }

  async hasUserLoggedContactAttemptToday(
    leadId: string,
    userId: string,
  ): Promise<boolean> {
    const dayKey = contactAttemptDayKey();
    const row = await this.contactAttemptModel
      .findOne({
        leadId: new Types.ObjectId(leadId),
        userId: new Types.ObjectId(userId),
        dayKey,
      })
      .lean()
      .exec();
    return !!row;
  }

  /** Records exactly one contact attempt for this user today and increments the lead counter. */
  async logContactAttempt(
    leadId: string,
    userId: string,
  ): Promise<LeadDocument> {
    const lead = await this.leadModel.findById(leadId).exec();
    if (!lead) {
      throw new NotFoundException("Lead not found");
    }

    const dayKey = contactAttemptDayKey();
    const already = await this.contactAttemptModel
      .findOne({
        leadId: new Types.ObjectId(leadId),
        userId: new Types.ObjectId(userId),
        dayKey,
      })
      .exec();
    if (already) {
      throw new ConflictException(
        "You have already logged a contact attempt for this lead today.",
      );
    }

    try {
      await this.contactAttemptModel.create({
        leadId: new Types.ObjectId(leadId),
        userId: new Types.ObjectId(userId),
        dayKey,
      });
    } catch (err: unknown) {
      const code = (err as { code?: number })?.code;
      if (code === 11000) {
        throw new ConflictException(
          "You have already logged a contact attempt for this lead today.",
        );
      }
      throw err;
    }

    const updated = await this.leadModel
      .findByIdAndUpdate(
        leadId,
        { $inc: { contactAttempts: 1 } },
        { new: true },
      )
      .exec();
    if (!updated) {
      throw new NotFoundException("Lead not found");
    }
    return updated;
  }

  /**
   * Backfill conversionDate for legacy documents so reporting does not depend on updatedAt.
   */
  async backfillMissingConversionDates(): Promise<{
    fromSales: number;
    fromUpdatedAt: number;
  }> {
    let fromSales = 0;
    const saleRows = await this.saleModel
      .find()
      .select({ leadId: 1, saleDate: 1 })
      .lean()
      .exec();
    for (const s of saleRows) {
      if (!s.leadId) continue;
      const res = await this.leadModel
        .updateOne(
          {
            _id: s.leadId,
            converted: true,
            $or: [
              { conversionDate: { $exists: false } },
              { conversionDate: null },
            ],
          },
          { $set: { conversionDate: s.saleDate } },
        )
        .exec();
      fromSales += res.modifiedCount ?? 0;
    }
    const res2 = await this.leadModel
      .updateMany(
        {
          converted: true,
          $or: [
            { conversionDate: { $exists: false } },
            { conversionDate: null },
          ],
        },
        [{ $set: { conversionDate: "$updatedAt" } }],
      )
      .exec();
    return { fromSales, fromUpdatedAt: res2.modifiedCount ?? 0 };
  }
}
