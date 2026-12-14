import type { APIRoute } from 'astro';
import { developerGroups } from '../lib/developerIndex';
import { llmsTxt } from '../lib/profileMarkdown';

export const prerender = true;

export const GET: APIRoute = async ({ site }) =>
  new Response(llmsTxt(await developerGroups('en'), site!), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
