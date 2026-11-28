import { Injectable } from '@nestjs/common';
import { PrismaClient } from '../generated/prisma';

/** Connects lazily on the first query. `npm run dev` applies migrations before start. */
@Injectable()
export class PrismaService extends PrismaClient {}
