import { Type } from "class-transformer";
import { IsEnum, IsIn, IsInt, IsOptional, IsUUID, Min } from "class-validator";
import { OfferCategory, OfferStatus } from "@prisma/client";

export class ListOffersQueryDto {
  @IsOptional()
  @IsEnum(OfferCategory)
  category?: OfferCategory;

  @IsOptional()
  @IsUUID()
  businessId?: string;

  @IsOptional()
  @IsEnum(OfferStatus)
  status?: OfferStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize?: number;

  /** Порядок по концу самовывоза: asc (по умолчанию, ближайшие первыми) или desc (новые и будущие первыми — для кабинета). */
  @IsOptional()
  @IsIn(["asc", "desc"])
  order?: "asc" | "desc";
}
