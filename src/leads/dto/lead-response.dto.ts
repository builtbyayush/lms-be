import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class LeadResponseDto {
  @ApiProperty({ example: "60d0fe4f5311236168a109ca", description: "Lead ID" })
  _id: string;

  @ApiProperty({ example: "John Doe", description: "Lead name" })
  name: string;

  @ApiProperty({ example: "+919876543210", description: "Mobile number" })
  mobile: string;

  @ApiProperty({ example: "Karnataka", description: "State" })
  state: string;

  @ApiPropertyOptional({ example: "Bangalore", description: "City" })
  city?: string;

  @ApiPropertyOptional({ example: "123 Main Street", description: "Address" })
  address?: string;

  @ApiPropertyOptional({ example: "560001", description: "Pincode/ZIP code" })
  pincode?: string;

  @ApiPropertyOptional({
    example: "jane.doe@example.com",
    description: "Email address",
  })
  email?: string;

  @ApiProperty({
    example: "60d0fe4f5311236168a109ca",
    description: "Influencer ID",
  })
  influencerId: string;

  @ApiProperty({ example: "SRC123", description: "Source code" })
  sourceCode: string;

  @ApiProperty({
    example: "60d0fe4f5311236168a109ca",
    description: "Created by user ID",
  })
  createdBy: string;

  @ApiPropertyOptional({
    example: "CONNECTED",
    enum: ["CONNECTED", "NOT_CONNECTED", "WRONG"],
    description: "Latest call status",
  })
  callStatus?: "CONNECTED" | "NOT_CONNECTED" | "WRONG";

  @ApiPropertyOptional({ example: 4, description: "Latest rating (1-5)" })
  rating?: number;

  @ApiPropertyOptional({
    example: "Left a voicemail",
    description: "Latest notes",
  })
  notes?: string;

  @ApiPropertyOptional({
    description: "Append-only follow-up notes with timestamps",
    isArray: true,
  })
  notesHistory?: {
    text: string;
    createdAt: string | null;
    createdBy: string | null;
  }[];

  @ApiPropertyOptional({
    example: "2026-02-01T10:00:00Z",
    description: "Follow-up date",
  })
  followUpDate?: Date;

  @ApiPropertyOptional({
    example: 0,
    description: "Contact / follow-up attempts recorded for this lead",
  })
  contactAttempts?: number;

  @ApiPropertyOptional({
    example: false,
    description:
      "True when the authenticated user has already logged a contact attempt for this lead today (IST)",
  })
  contactAttemptLoggedToday?: boolean;

  @ApiPropertyOptional({
    example: false,
    description: "Whether converted to sale",
  })
  converted?: boolean;

  @ApiPropertyOptional({
    example: "2026-03-15T10:00:00.000Z",
    description:
      "When the lead was first converted; used for reporting (set once, not shifted by later edits)",
  })
  conversionDate?: Date;

  @ApiPropertyOptional({
    example: "NO",
    enum: ["YES", "NO", "APPLIED", "APPLIED_THROUGH_US"],
    description: "GST status",
  })
  gstStatus?: "YES" | "NO" | "APPLIED" | "APPLIED_THROUGH_US";

  @ApiPropertyOptional({
    example: null,
    description: "Sales amount (null if not converted)",
  })
  salesAmount?: number | null;

  @ApiPropertyOptional({
    example: 200,
    description: "Amount collected so far on a converted lead",
  })
  amountPaid?: number | null;

  @ApiPropertyOptional({
    example: 7300,
    description: "Remaining balance: max(0, salesAmount - amountPaid)",
  })
  pendingAmount?: number;

  @ApiPropertyOptional({
    example: false,
    description: "Whether payment information has been shared with the lead",
  })
  paymentInfoShared?: boolean;

  @ApiPropertyOptional({
    example: "STANDARD",
    description: "Conversion product / plan",
  })
  conversionProductPlan?: string;

  @ApiPropertyOptional({
    example: ["amazon", "meesho"],
    description: "Selected marketplace platforms",
    isArray: true,
  })
  marketplacePlatforms?: string[];

  @ApiPropertyOptional({ example: "single", enum: ["single", "all"] })
  platformScope?: "single" | "all" | null;

  @ApiPropertyOptional({ example: "29ABCDE1234F1Z5" })
  gstin?: string;

  @ApiPropertyOptional({ example: "Acme Traders" })
  companyName?: string;

  @ApiPropertyOptional({
    example: "synced",
    enum: ["pending", "synced", "failed", "skipped"],
    description: "After Sales webhook sync status",
  })
  afterSalesSyncStatus?: "pending" | "synced" | "failed" | "skipped";

  @ApiPropertyOptional({
    description: "Last After Sales sync error (if failed)",
  })
  afterSalesSyncError?: string;

  @ApiPropertyOptional({ description: "Last After Sales sync attempt" })
  afterSalesLastSyncAt?: Date;

  @ApiProperty({
    example: "2026-01-22T16:07:52.623Z",
    description: "Creation timestamp",
  })
  createdAt?: Date;

  @ApiProperty({
    example: "2026-01-22T16:07:52.623Z",
    description: "Last update timestamp",
  })
  updatedAt?: Date;
}
