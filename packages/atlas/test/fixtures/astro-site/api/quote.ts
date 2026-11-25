import { quoteSchema } from '../src/schemas/quote';

export default async function handler(request: Request): Promise<Response> {
  const body = quoteSchema.parse(await request.json());
  return new Response(JSON.stringify({ ok: true, name: body.name }));
}
