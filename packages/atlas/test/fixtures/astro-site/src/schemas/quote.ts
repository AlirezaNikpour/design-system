import { z } from 'zod';

export const quoteSchema = z.object({ name: z.string(), email: z.string() });
