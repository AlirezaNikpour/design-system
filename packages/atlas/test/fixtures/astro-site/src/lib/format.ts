import { SITE_NAME } from './site';

export function formatTitle(title: string): string {
  return `${title} | ${SITE_NAME}`;
}
