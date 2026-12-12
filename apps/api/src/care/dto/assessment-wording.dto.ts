import { IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

/** The shape is checked here; whether the words are allowed for that tool is checked against the tool itself. */
export class SaveAssessmentWordingDto {
  @IsString() @IsOptional() @MaxLength(500) description?: string;
  @IsObject() @IsOptional() questions?: Record<string, { label?: string; options?: string[] }>;
}

export class AssessmentWordingParamDto {
  @IsString() type: string;
}
