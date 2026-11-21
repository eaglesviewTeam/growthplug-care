import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';

/** Per-organisation, per-year unique references such as COMP-2026-0001. */
@Injectable()
export class ReferenceService {
  constructor(private readonly prisma: PrismaService) {}

  async next(organisationId: string, prefix: string): Promise<string> {
    const year = new Date().getUTCFullYear();
    const rows = await this.prisma.$queryRaw<{ last_value: number }[]>`
      INSERT INTO reference_sequences (organisation_id, prefix, year, last_value, updated_at)
      VALUES (${organisationId}, ${prefix}, ${year}, 1, now())
      ON CONFLICT (organisation_id, prefix, year)
      DO UPDATE SET last_value = reference_sequences.last_value + 1, updated_at = now()
      RETURNING last_value`;
    return `${prefix}-${year}-${String(rows[0].last_value).padStart(4, '0')}`;
  }
}
