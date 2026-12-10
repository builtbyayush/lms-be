import {
  IsNotEmpty,
  IsMongoId,
  IsNumber,
  IsEnum,
  IsDateString,
  Min,
  IsOptional,
  IsArray,
  ArrayMinSize,
} from "class-validator";
import {
  CONVERSION_PRODUCT_PLANS,
  MARKETPLACE_PLATFORMS,
} from "../../common/conversion-options";
import { ApiProperty } from "@nestjs/swagger";

export class ConvertLeadDto {
  @ApiProperty({
    example: "60d0fe4f5311236168a109ca",
    description: "Lead id to convert",
  })
  @IsMongoId()
  @IsNotEmpty()
  leadId: string;

  @ApiProperty({
    example: 2500,
    description: "Sale amount in the smallest currency unit",
  })
  @IsNumber()
  @Min(0)
  @IsNotEmpty()
  saleAmount: number;

  @ApiProperty({
    example: 200,
    description: "Amount collected so far (0 through saleAmount)",
    required: false,
  })
  @IsNumber()
  @Min(0)
  @IsOptional()
  amountPaid?: number;

  @ApiProperty({
    example: "YES",
    enum: ["APPLIED", "APPLIED_THROUGH_US", "YES", "NO"],
    description: "GST status: APPLIED | APPLIED_THROUGH_US | YES | NO",
  })
  @IsEnum(["APPLIED", "APPLIED_THROUGH_US", "YES", "NO"])
  @IsNotEmpty()
  gstStatus: "APPLIED" | "APPLIED_THROUGH_US" | "YES" | "NO";

  @ApiProperty({
    example: "2026-01-21T10:00:00Z",
    description: "Sale date (ISO string)",
  })
  @IsDateString()
  @IsNotEmpty()
  saleDate: string;

  @ApiProperty({
    example: "STANDARD",
    enum: CONVERSION_PRODUCT_PLANS,
    description: "Product / plan for After Sales",
  })
  @IsEnum(CONVERSION_PRODUCT_PLANS)
  @IsNotEmpty()
  conversionProductPlan: (typeof CONVERSION_PRODUCT_PLANS)[number];

  @ApiProperty({
    example: ["amazon", "flipkart"],
    enum: MARKETPLACE_PLATFORMS,
    isArray: true,
  })
  @IsArray()
  @IsEnum(MARKETPLACE_PLATFORMS, { each: true })
  @ArrayMinSize(1)
  marketplacePlatforms: (typeof MARKETPLACE_PLATFORMS)[number][];
}
