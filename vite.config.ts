import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { game } from './src/game/config.ts';
import type { AnyGame } from './src/kit/core/define.ts';
import { BODY_END, BODY_START, HEAD_END, HEAD_START, fillBlock, headHtml, homeBody, homeMeta } from './src/kit/core/pages.ts';
import { permittedAssets } from './src/kit/core/sources.ts';

/** Fills the front page's `<head>` and its plain content from the game's config. */
function kitHtml(config: AnyGame): Plugin {
  return {
    name: 'kit-html',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const withHead = fillBlock(html, HEAD_START, HEAD_END, headHtml(config, homeMeta(config)));
        // The front page says, as every page does, when the site shows files that are not open.
        const sources = JSON.parse(readFileSync(new URL('./data/sources.json', import.meta.url), 'utf8')) as { assets: { permission?: unknown }[] };
        const permitted = permittedAssets(sources.assets).length;
        return fillBlock(withHead, BODY_START, BODY_END, homeBody(config, permitted)).replace(
          '<html lang="en">',
          `<html lang="${config.languages[0]}">`,
        );
      },
    },
  };
}

const BROWSERS = ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'];

export default defineConfig({
  // The base path is set in one place: `site.basePath` in src/game/config.ts.
  base: game.site.basePath,
  plugins: [react(), kitHtml(game as unknown as AnyGame)],
  build: {
    // The oldest browsers the site is built for (spring 2023). The kit's styles need them anyway:
    // cascade layers, dynamic viewport units and color-mix(). docs/DESIGN.md has the versions.
    target: BROWSERS,
    // Hashed build output goes to dist/app/, clear of anything in public/.
    assetsDir: 'app',
    // Icons and pictures are plain files in public/; nothing is inlined.
    assetsInlineLimit: 0,
  },
  server: { port: Number(process.env.KIT_PORT) || 5173, strictPort: true },
});
