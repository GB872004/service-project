import { Injectable } from '@nestjs/common';
import { PrismaClient } from '../generated/prisma';

/** Connects lazily on the first query; `prisma migrate deploy` at container start already fails fast on a bad DB. */
@Injectable()
export class PrismaService extends PrismaClient {}
