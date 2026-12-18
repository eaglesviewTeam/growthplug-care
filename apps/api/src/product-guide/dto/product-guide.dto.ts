import { Type } from 'class-transformer';
import { IsArray, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { PRODUCT_GUIDE_LIMITS } from '@growthplug-care/shared-types';
import { GUIDE_ID_PATTERN } from '../constants/product-guide.constants';

export class AddGuideImageDto {
  @IsString() @Matches(GUIDE_ID_PATTERN) guideKey: string;
  @IsString() @Matches(GUIDE_ID_PATTERN) sectionId: string;
  @IsOptional() @IsString() @MaxLength(PRODUCT_GUIDE_LIMITS.caption) caption?: string;
}

export class UpdateGuideImageDto {
  @IsOptional() @IsString() @MaxLength(PRODUCT_GUIDE_LIMITS.caption) caption?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(1000) sortOrder?: number;
}

export class SaveGuideSectionTextDto {
  @IsString() @MaxLength(PRODUCT_GUIDE_LIMITS.titleLength) title: string;
  @IsString() @MaxLength(PRODUCT_GUIDE_LIMITS.summaryLength) summary: string;
  /** Checked in full by validateGuideBlocks, which knows each block's shape. */
  @IsArray() blocks: unknown[];
}
