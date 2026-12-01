import type { APIRoute } from 'astro';
import { getAuthPublicConfig } from '../../../lib/auth/config';
import { jsonResponse } from '../../../lib/auth/http';

export const prerender = false;

export const GET: APIRoute = () => jsonResponse(getAuthPublicConfig());