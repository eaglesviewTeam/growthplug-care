import { Controller, Get, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { SearchQueryDto } from './dto/search.dto';
import { SearchService } from './search.service';

/** The search bar. No permission of its own: every kind of record is checked against the person's own access. */
@Controller('search')
export class SearchController {
  constructor(private readonly search: SearchService) {}

  @Get()
  @Throttle({ default: { limit: 40, ttl: 60_000 } })
  find(@CurrentUser() user: RequestUser, @Query() query: SearchQueryDto) {
    return this.search.search(user, query.q);
  }
}
