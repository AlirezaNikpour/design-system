import { getProjects } from '~/lib/content';

export async function GET() {
  const projects = await getProjects();
  return new Response(`<rss>${projects.length}</rss>`);
}
