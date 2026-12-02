import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    // Vòng 6 (D): tách chunk lớn ra khỏi chunk chính để chunk chính < 1 MB.
    // (Dạng hàm vì bản Rolldown/Vite này chỉ nhận ManualChunksFunction.)
    build: {
      rollupOptions: {
        output: {
          manualChunks: (id: string) => {
            if (id.includes('node_modules/three')) return 'three';
            if (id.includes('node_modules/katex')) return 'katex';
            if (id.includes('node_modules/@mediapipe/tasks-vision'))
              return 'mediapipe-tasks-vision';
            return undefined;
          },
        },
      },
    },
  };
});
