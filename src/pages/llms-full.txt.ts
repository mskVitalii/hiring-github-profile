import type { APIRoute } from 'astro';
import { developerGroups } from '../lib/developerIndex';
import { languagePages } from '../lib/languageIndex';
import { llmsFullTxt } from '../lib/profileMarkdown';

export const prerender = true;

export const GET: APIRoute = async ({ site }) => {
  const groups = await developerGroups('en');
  return new Response(llmsFullTxt(groups, site!, languagePages(groups)), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
