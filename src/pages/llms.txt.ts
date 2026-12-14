import type { APIRoute } from 'astro';
import { developerGroups } from '../lib/developerIndex';
import { languagePages } from '../lib/languageIndex';
import { llmsTxt } from '../lib/profileMarkdown';

export const prerender = true;

export const GET: APIRoute = async ({ site }) => {
  const groups = await developerGroups('en');
  return new Response(llmsTxt(groups, site!, languagePages(groups)), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
