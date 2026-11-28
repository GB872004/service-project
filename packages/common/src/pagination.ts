import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { PageMeta } from './response';

/** Use as `@Query() q: PaginationQueryDto`. Query format: ?page=1&limit=20 */
export class PaginationQueryDto {
  @Type(() => Number) @IsInt() @Min(1) @IsOptional()
  page: number = 1;

  @Type(() => Number) @IsInt() @Min(1) @Max(100) @IsOptional()
  limit: number = 20;

  get skip(): number {
    return (this.page - 1) * this.limit;
  }
}

/** Return this from a controller; the response interceptor puts `meta` next to `data`. */
export class Paginated<T> {
  constructor(public items: T[], public meta: PageMeta) {}
  static of<T>(items: T[], total: number, q: PaginationQueryDto) {
    return new Paginated(items, {
      page: q.page,
      limit: q.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / q.limit)),
    });
  }
}
