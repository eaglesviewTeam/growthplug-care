import { BadRequestException, Injectable, type PipeTransform } from '@nestjs/common';
import { GUIDE_ID_PATTERN } from '../constants/product-guide.constants';

/** A guide or section id from the address; anything outside the allowed shape is refused. */
@Injectable()
export class GuideIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!GUIDE_ID_PATTERN.test(value)) throw new BadRequestException('That guide or section does not exist.');
    return value;
  }
}
