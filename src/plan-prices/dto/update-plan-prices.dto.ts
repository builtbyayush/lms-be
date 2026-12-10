import { ApiProperty } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsNumber,
  Min,
  ValidateNested,
} from "class-validator";
import { CONVERSION_PRODUCT_PLANS } from "../../common/conversion-options";

export class PlanPriceItemDto {
  @ApiProperty({ enum: CONVERSION_PRODUCT_PLANS, example: "STANDARD" })
  @IsEnum(CONVERSION_PRODUCT_PLANS)
  plan: (typeof CONVERSION_PRODUCT_PLANS)[number];

  @ApiProperty({ example: 7500, description: "Current list price for this plan" })
  @IsNumber()
  @Min(0)
  price: number;
}

export class UpdatePlanPricesDto {
  @ApiProperty({ type: [PlanPriceItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PlanPriceItemDto)
  prices: PlanPriceItemDto[];
}
