import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Serves root `assets/` in dev and copies it cleanly into `dist/assets/` on build,
 * keeping one single source of truth for pixel-art sprites, animations, and audio.
 */
function gameAssetsPlugin(): Plugin {
  const rootDir = process.cwd();
  const assetsSrc = path.resolve(rootDir, 'assets');

  return {
    name: 'game-assets-plugin',
    configureServer(server) {
      server.middlewares.use('/assets', (req, res, next) => {
        const cleanUrl = (req.url || '').split('?')[0];
        const filePath = path.join(assetsSrc, decodeURIComponent(cleanUrl));
        if (filePath.startsWith(assetsSrc) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
          const ext = path.extname(filePath).toLowerCase();
          const types: Record<string, string> = {
            '.png': 'image/png',
            '.webp': 'image/webp',
            '.jpg': 'image/jpeg',
            '.mp3': 'audio/mpeg',
            '.json': 'application/json',
          };
          res.setHeader('Content-Type', types[ext] || 'application/octet-stream');
          fs.createReadStream(filePath).pipe(res);
          return;
        }
        next();
      });
    },
    closeBundle() {
      const distAssets = path.resolve(rootDir, 'dist', 'assets');
      if (fs.existsSync(assetsSrc)) {
        fs.cpSync(assetsSrc, distAssets, { recursive: true });
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), gameAssetsPlugin()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:4173',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    assetsDir: 'app',
    emptyOutDir: true,
  },
});
