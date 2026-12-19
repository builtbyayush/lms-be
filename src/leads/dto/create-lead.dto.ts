import {
  IsNotEmpty,
  IsString,
  IsMongoId,
  IsMobilePhone,
  IsOptional,
  IsEmail,
  IsEnum,
  IsNumber,
  IsBoolean,
  IsDateString,
  Min,
  Max,
  ValidateIf,
  IsArray,
  ArrayMinSize,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  CONVERSION_PRODUCT_PLANS,
  MARKETPLACE_PLATFORMS,
  PLATFORM_SCOPES,
} from "../../common/conversion-options";

export class CreateLeadDto {
  @ApiPropertyOptional({
    example: "Jane Doe",
    description: "Full name of the lead",
  })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({
    example: "+919876543210",
    description: "Mobile phone number (required)",
  })
  @IsMobilePhone()
  @IsNotEmpty()
  mobile: string;

  @ApiPropertyOptional({
    example: "Karnataka",
    description: "State of the lead",
  })
  @IsString()
  @IsOptional()
  state?: string;

  @ApiPropertyOptional({
    example: "Bangalore",
    description: "City of the lead",
  })
  @IsString()
  @IsOptional()
  city?: string;

  @ApiPropertyOptional({
    example: "123 Main Street",
    description: "Address of the lead",
  })
  @IsString()
  @IsOptional()
  address?: string;

  @ApiPropertyOptional({ example: "560001", description: "Pincode/ZIP code" })
  @IsString()
  @IsOptional()
  pincode?: string;

  @ApiPropertyOptional({
    example: "jane.doe@example.com",
    description: "Email address of the lead",
  })
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiProperty({
    example: "60d0fe4f5311236168a109ca",
    description: "Influencer id (mongo id)",
  })
  @IsMongoId()
  influencerId: string;

  @ApiProperty({
    example: "SRC123",
    description: "Source code assigned to the lead",
  })
  @IsString()
  @IsNotEmpty()
  sourceCode: string;

  @ApiProperty({
    example: "CONNECTED",
    enum: ["CONNECTED", "NOT_CONNECTED", "BUSY", "WRONG", "WRONG_NUMBER"],
    description: "Latest call status",
  })
  @IsEnum(["CONNECTED", "NOT_CONNECTED", "BUSY", "WRONG", "WRONG_NUMBER"])
  callStatus: "CONNECTED" | "NOT_CONNECTED" | "BUSY" | "WRONG" | "WRONG_NUMBER";

  @ApiPropertyOptional({
    example: 4,
    description:
      "Rating from 1 to 5 (required unless callStatus is WRONG_NUMBER)",
    minimum: 1,
    maximum: 5,
  })
  @ValidateIf((o) => o.callStatus !== "WRONG_NUMBER")
  @IsNumber()
  @Min(1)
  @Max(5)
  @IsNotEmpty()
  rating?: number;

  @ApiProperty({
    example: "Left a voicemail",
    description: "Notes about the lead",
  })
  @IsString()
  @IsNotEmpty()
  notes: string;

  @ApiProperty({
    example: "2026-02-01T10:00:00Z",
    description: "Follow-up date (ISO string) — required when creating a lead",
  })
  @IsDateString()
  @IsNotEmpty()
  followUpDate: string;

  @ApiPropertyOptional({
    example: 0,
    description: "Number of contact / follow-up attempts so far",
    minimum: 0,
  })
  @IsNumber()
  @Min(0)
  @IsOptional()
  contactAttempts?: number;

  @ApiPropertyOptional({
    example: false,
    description: "Whether lead has been converted to sale",
  })
  @IsBoolean()
  @IsOptional()
  converted?: boolean;

  @ApiPropertyOptional({
    example: "NO",
    enum: ["YES", "NO", "APPLIED", "APPLIED_THROUGH_US"],
    description: "GST status: YES | NO | APPLIED | APPLIED_THROUGH_US",
  })
  @IsEnum(["YES", "NO", "APPLIED", "APPLIED_THROUGH_US"])
  @IsOptional()
  gstStatus?: "YES" | "NO" | "APPLIED" | "APPLIED_THROUGH_US";

  @ApiPropertyOptional({
    example: null,
    description: "Sales amount (null if not converted)",
  })
  @IsNumber()
  @IsOptional()
  salesAmount?: number | null;

  @ApiPropertyOptional({
    example: false,
    description: "Whether payment information has been shared with the lead",
  })
  @IsBoolean()
  @IsOptional()
  paymentInfoShared?: boolean;

  @ApiPropertyOptional({ example: 200 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  amountPaid?: number | null;

  @ApiPropertyOptional({ example: "STANDARD", enum: CONVERSION_PRODUCT_PLANS })
  @IsEnum(CONVERSION_PRODUCT_PLANS)
  @IsOptional()
  conversionProductPlan?: (typeof CONVERSION_PRODUCT_PLANS)[number];

  @ApiPropertyOptional({
    example: ["amazon"],
    enum: MARKETPLACE_PLATFORMS,
    isArray: true,
  })
  @IsArray()
  @IsEnum(MARKETPLACE_PLATFORMS, { each: true })
  @ArrayMinSize(1)
  @IsOptional()
  marketplacePlatforms?: (typeof MARKETPLACE_PLATFORMS)[number][];

  @ApiPropertyOptional({ example: "single", enum: PLATFORM_SCOPES })
  @IsEnum(PLATFORM_SCOPES)
  @IsOptional()
  platformScope?: (typeof PLATFORM_SCOPES)[number];

  @ApiPropertyOptional({ example: "29ABCDE1234F1Z5" })
  @IsString()
  @IsOptional()
  gstin?: string;

  @ApiPropertyOptional({ example: "Acme Traders" })
  @IsString()
  @IsOptional()
  companyName?: string;
}
