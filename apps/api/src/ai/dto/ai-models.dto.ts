import { IsString, Matches } from 'class-validator';
import { GEMINI_MODEL_NAME } from '../constants/ai.constants';

const NAME_MESSAGE = 'A Gemini model name looks like gemini-3.5-flash: it starts with "gemini-" and uses only letters, digits, dots and dashes.';

export class UpdateAiModelsDto {
  @IsString() @Matches(GEMINI_MODEL_NAME, { message: NAME_MESSAGE }) defaultModel: string;
  @IsString() @Matches(GEMINI_MODEL_NAME, { message: NAME_MESSAGE }) fastModel: string;
}

export class TestAiModelDto {
  @IsString() @Matches(GEMINI_MODEL_NAME, { message: NAME_MESSAGE }) model: string;
}
