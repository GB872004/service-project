import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map } from 'rxjs';
import { Paginated } from '../pagination';
import { ok } from '../response';

/** Wraps every returned value as `{ success: true, data, meta? }`. Controllers just return plain data. */
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(
      map((value) => (value instanceof Paginated ? ok(value.items, value.meta) : ok(value ?? null))),
    );
  }
}
