import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { open: true },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        docs: resolve(__dirname, 'docs/index.html'),
        blog: resolve(__dirname, 'blog/index.html'),
        blogRawChats: resolve(__dirname, 'blog/raw-chats-vs-llm-memory/index.html'),
      },
    },
  },
});
