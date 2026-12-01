import node from '@astrojs/node';
import react from '@astrojs/react';
import vercel from '@astrojs/vercel';
import { defineConfig } from 'astro/config';

const onVercel = Boolean(process.env.VERCEL);

export default defineConfig({
  output: 'server',
  adapter: onVercel
    ? vercel({ skewProtection: true, webAnalytics: { enabled: true } })
    : node({ mode: 'standalone' }),
  integrations: [react()],
  vite: {
    build: {
      // three.js alone is ~730 kB; it is only fetched lazily by the WebGL scenes
      chunkSizeWarningLimit: 800,
    },
    ssr: {
      external: ['pg', 'better-sqlite3', 'better-auth'],
    },
  },
});
