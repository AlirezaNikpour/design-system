import { getCollection } from 'astro:content';
import { formatTitle } from './format';

export async function getProjects() {
  const entries = await getCollection('projects');
  return entries.map((entry) => ({ ...entry, title: formatTitle(entry.data.title) }));
}
