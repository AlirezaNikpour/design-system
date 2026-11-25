import react from '@astrojs/react';
import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  integrations: [react()],
  vite: {
    build: {
      // three.js alone is ~730 kB; it is only fetched lazily by the WebGL scenes
      chunkSizeWarningLimit: 800,
    },
  },
});
