import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { game } from './src/game/config.ts';
import { groundShown, withBuild, type AnyGame } from './src/kit/core/define.ts';
import { languageDir } from './src/kit/core/language.ts';
import { BODY_END, BODY_START, HEAD_END, HEAD_START, fillBlock, headHtml, homeBody, homeMeta } from './src/kit/core/pages.ts';
import { groundAssets, noticeCounts, shownSources, withoutPictures } from './src/kit/core/sources.ts';

const fileOf = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

/**
 * The files a site shows on a ground of its own (the entries of `data/sources.json` with a `ground`),
 * and the switch for them, which stands in `src/game/build.ts`: the one setting of that file that
 * decides what the page is built from. The page does not import the file, so it is read here.
 */
const buildFile = new URL('./src/game/build.ts', import.meta.url);
// Read as the scripts read it (`withBuild`): a switch that stands in the config is refused here too.
const whole = withBuild<object>(game, existsSync(buildFile) ? ((await import(buildFile.href)) as { build?: unknown }).build : undefined);
const onGround = groundAssets((JSON.parse(readFileSync(fileOf('./data/sources.json'), 'utf8')) as { assets: { file?: unknown; ground?: unknown }[] }).assets);
/** Whether the site shows such a file: it has one, and the switch is not off. */
const groundOn = onGround.length > 0 && groundShown(whole);
/** Whether such files are switched off: the page is then built as if the record and the cards had none. */
const groundOff = onGround.length > 0 && !groundShown(whole);

/** Fills the front page's `<head>` and its plain content from the game's config. */
function kitHtml(config: AnyGame): Plugin {
  return {
    name: 'kit-html',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const withHead = fillBlock(html, HEAD_START, HEAD_END, headHtml(config, homeMeta(config)));
        // The front page says, as every page does, when the site shows files that are not open, and
        // when it shows pictures that a model made.
        const sources = JSON.parse(readFileSync(new URL('./data/sources.json', import.meta.url), 'utf8')) as { assets: { permission?: unknown; madeByModel?: unknown }[] };
        const { permitted, model } = noticeCounts(sources.assets);
        // The pages as they are built are in the first language, and say which way that is written.
        const first = config.languages[0];
        return fillBlock(withHead, BODY_START, BODY_END, homeBody(config, permitted, model)).replace(
          '<html lang="en">',
          `<html lang="${first}"${languageDir(config, first) === 'rtl' ? ' dir="rtl"' : ''}>`,
        );
      },
    },
  };
}

/**
 * `data/sources.json` as the page's script gets it: without the files an entry keeps outside
 * `public/` (`original`, `copies`) and without how a model made a picture, but for the model's name
 * (no prompt, no seed). The checks read those from the file; no visitor is sent them.
 */
function kitSources(): Plugin {
  const file = fileOf('./data/sources.json');
  return {
    name: 'kit-sources',
    enforce: 'pre',
    load(id) {
      if (path.resolve(id.split('?')[0]!) !== file) return null;
      const data = JSON.parse(readFileSync(file, 'utf8')) as { assets: object[] };
      // With the files on a ground switched off, the page gets the record without their entries.
      return JSON.stringify({ ...data, assets: shownSources(data.assets, !groundOff) });
    },
  };
}

/**
 * What the files on a ground change in what the page is built from. A site that has none, and that
 * is every site that does nothing about it, is built exactly as without this plugin.
 *
 * Shown: the kit's style sheet gets the rules for them (`src/kit/styles/ground.css`), and the code
 * that draws their list on the credits page and their line under a card's picture stays in the
 * script (`KIT_GROUND`, below).
 *
 * Switched off: `data/cards.json` reaches the page without the pictures that are such files, so a
 * card that had one is a card without a picture. (Their entries are left out by `kitSources`, and
 * `scripts/build-pages.mjs` takes the files themselves out of what is shipped.)
 */
function kitGround(config: AnyGame): Plugin {
  const cards = fileOf('./data/cards.json');
  const styles = fileOf('./src/kit/styles/kit.css');
  const rules = fileOf('./src/kit/styles/ground.css');
  const pictures = Object.entries(config.fields).flatMap(([name, def]) => (def.kind === 'picture' ? [name] : []));
  return {
    name: 'kit-ground',
    enforce: 'pre',
    load(id) {
      if (!groundOff || path.resolve(id.split('?')[0]!) !== cards) return null;
      const data = JSON.parse(readFileSync(cards, 'utf8')) as { cards: Record<string, unknown>[] };
      return JSON.stringify({ ...data, cards: withoutPictures(data.cards, pictures, onGround) });
    },
    transform(code, id) {
      if (!groundOn || path.resolve(id.split('?')[0]!) !== styles) return null;
      this.addWatchFile(rules);
      return `${code}\n${readFileSync(rules, 'utf8')}`;
    },
  };
}

const BROWSERS = ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'];

export default defineConfig({
  // The base path is set in one place: `site.basePath` in src/game/config.ts.
  base: game.site.basePath,
  // Whether the site shows a file on a ground. Where it does not, the code for such files is cut
  // out of the script as it is built: a site without one is sent nothing of it.
  define: { KIT_GROUND: JSON.stringify(groundOn) },
  plugins: [react(), kitHtml(game as unknown as AnyGame), kitSources(), kitGround(game as unknown as AnyGame)],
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
