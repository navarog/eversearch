/**
 * The HTML that is the same for a person and for a crawler: the tags in
 * `<head>` and the plain content of a page before the app starts. Used by the
 * Vite build for the front page and by `scripts/build-pages.mjs` for the page
 * of every card, the credits page, `404.html`, the sitemap and `robots.txt`.
 */
import { en } from '../i18n/en.ts';
import { SITE_ICON_TYPES, siteIcon, type AnyCard, type AnyGame } from './define.ts';
import { makeTranslator, type Translator } from './i18n.ts';
import { GROUND_TEXTS, creditGroups, groundGroups, madeByModel, noticeCounts, onGround, type Ground, type Permission } from './sources.ts';
import { noticeParagraphs, plainText, truncate } from './text.ts';

export const HEAD_START = '<!--kit:head-->';
export const HEAD_END = '<!--/kit:head-->';
export const BODY_START = '<!--kit:body-->';
export const BODY_END = '<!--/kit:body-->';

/**
 * Key under which the visitor's theme choice is remembered. It is the one
 * name without the base path (see storage.ts): light or dark is about the
 * visitor's eyes, not about one game, so sites on the same host follow one
 * choice. Only "light" and "dark" are read; anything else is "as the system".
 */
export const THEME_KEY = 'kit:theme';

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface PageMeta {
  readonly title: string;
  readonly description: string;
  /** Path below the base: `''`, `card/<slug>/`, `credits/`. */
  readonly path: string;
  /** Keep the page out of search engines (the 404 page). */
  readonly noindex?: boolean;
}

export function pageUrl(game: AnyGame, path: string): string {
  return `${game.site.origin}${game.site.basePath}${path}`;
}

/**
 * Sets the theme before the first paint, so a dark-mode visitor never sees a
 * white flash. Kept tiny: it runs inline in every page.
 */
export function themeScript(game: AnyGame): string {
  const { light, dark } = game.site.themeColor;
  return (
    `(function(){var d=document.documentElement,t=null;try{t=localStorage.getItem(${JSON.stringify(THEME_KEY)})}catch(e){}` +
    `if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";` +
    `d.dataset.theme=t;var m=document.querySelector('meta[name="theme-color"]');` +
    `if(m)m.content=t==="dark"?${JSON.stringify(dark)}:${JSON.stringify(light)}})()`
  );
}

/**
 * The tag that names the site's icon. A site without one says so with an address that holds
 * nothing: a page that names no icon at all sends the browser to the top of the host for
 * `favicon.ico`, which is another site's file where the site is a folder of a host.
 */
function iconTag(game: AnyGame): string {
  const file = siteIcon(game);
  if (file === null) return '<link rel="icon" href="data:,">';
  const type = SITE_ICON_TYPES[(file.split('.').pop() ?? '').toLowerCase()];
  return `<link rel="icon" href="${escapeHtml(game.site.basePath + file)}"${type ? ` type="${type}"` : ''}>`;
}

export function headHtml(game: AnyGame, page: PageMeta): string {
  const { site } = game;
  const base = site.basePath;
  const url = pageUrl(game, page.path);
  const tags = [
    `<title>${escapeHtml(page.title)}</title>`,
    `<meta name="description" content="${escapeHtml(page.description)}">`,
    page.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${escapeHtml(url)}">`,
    `<meta name="theme-color" content="${escapeHtml(site.themeColor.light)}">`,
    iconTag(game),
    '<meta property="og:type" content="website">',
    `<meta property="og:site_name" content="${escapeHtml(site.name)}">`,
    `<meta property="og:title" content="${escapeHtml(page.title)}">`,
    `<meta property="og:description" content="${escapeHtml(page.description)}">`,
  ];
  if (!page.noindex) tags.push(`<meta property="og:url" content="${escapeHtml(url)}">`);
  if (site.previewImage) {
    tags.push(
      `<meta property="og:image" content="${escapeHtml(pageUrl(game, site.previewImage))}">`,
      '<meta name="twitter:card" content="summary_large_image">',
    );
  } else {
    tags.push('<meta name="twitter:card" content="summary">');
  }
  for (const font of site.preloadFonts ?? []) {
    tags.push(`<link rel="preload" href="${base}${font}" as="font" type="font/woff2" crossorigin>`);
  }
  tags.push(`<script>${themeScript(game)}</script>`);
  return tags.join('\n    ');
}

/**
 * The texts of the pages written at build time. They are in the game's first
 * language, the one the page's `lang` attribute names; the app switches to the
 * visitor's language once it runs.
 */
function pageTexts(game: AnyGame): Translator {
  const first = game.languages[0];
  return makeTranslator(first, [game.texts[first] ?? {}, en]);
}

export function homeMeta(game: AnyGame): PageMeta {
  return { title: game.site.name, description: game.site.description, path: '' };
}

/**
 * How every page written at build time ends: the site's notice (the text `footer.notice`, whole,
 * with its paragraphs and links) and the site's own links. The app's footer says the same once it
 * runs; a crawler, a link preview and a visitor without JavaScript read it here. `permitted` is the
 * number of files the site shows with permission (see sources.ts): with one or more, the notice says
 * that not everything here is open, and leads to the credits, which name them. `model` is the number
 * of pictures a model made: with one or more, the notice says that the site shows such pictures, in
 * a sentence of its own, and leads to the credits as well.
 */
export function noticeHtml(game: AnyGame, permitted = 0, model = 0): string {
  const { site } = game;
  const t = pageTexts(game);
  const notice = t('footer.notice', { publisher: site.publisher, game: site.game });
  const paragraphs = noticeParagraphs(notice)
    .map((pieces) => {
      const inner = pieces.map((piece) => (piece.href ? `<a href="${escapeHtml(piece.href)}">${escapeHtml(piece.text)}</a>` : escapeHtml(piece.text)));
      return `<p>${inner.join('')}</p>`;
    })
    .join('');
  const credits = `<a href="${site.basePath}credits/">${escapeHtml(t('footer.credits'))}</a>`;
  const notOpen = permitted > 0 ? `<p data-permission-notice>${escapeHtml(t('footer.permission'))} ${credits}</p>` : '';
  const byModel = model > 0 ? `<p data-model-notice>${escapeHtml(t('footer.model'))} ${credits}</p>` : '';
  const links = (site.links ?? []).map((link) => `<li><a href="${escapeHtml(link.url)}">${escapeHtml(link.name)}</a></li>`).join('');
  return `<footer class="kit-static kit-static--notice" data-notice>${paragraphs}${notOpen}${byModel}${links ? `<ul>${links}</ul>` : ''}</footer>`;
}

/** What a visitor without JavaScript, and a crawler, reads on the front page. */
export function homeBody(game: AnyGame, permitted = 0, model = 0): string {
  return (
    `<main class="kit-static"><h1>${escapeHtml(game.site.name)}</h1>` +
    `<p>${escapeHtml(game.site.description)}</p>` +
    `<noscript><p>${escapeHtml(pageTexts(game)('page.noScript'))}</p></noscript></main>` +
    noticeHtml(game, permitted, model)
  );
}

/** Label of a value from the game's default-language texts, else the value. */
function label(game: AnyGame, key: string, fallback: string): string {
  return game.texts[game.languages[0]]?.[key] ?? fallback;
}

/** One line per filled-in field of a card, in words: "Type: Vessel". */
export function cardFacts(game: AnyGame, card: AnyCard): string[] {
  const facts: string[] = [];
  for (const [key, def] of Object.entries(game.fields)) {
    const value = card[key];
    if (value === undefined || key === 'id' || key === 'name') continue;
    // The field's own label, else the label of a filter on that field.
    const filter = game.filters.find((f) => f.field === key);
    const name = label(game, `field.${key}`, filter ? label(game, `filter.${filter.id}`, key) : key);
    if (def.kind === 'oneOf') facts.push(`${name}: ${label(game, `value.${key}.${String(value)}`, String(value))}`);
    else if (def.kind === 'manyOf' && Array.isArray(value) && value.length > 0) {
      facts.push(`${name}: ${value.map((v: string) => label(game, `value.${key}.${v}`, v)).join(', ')}`);
    } else if (def.kind === 'number') facts.push(`${name}: ${String(value)}`);
  }
  return facts;
}

/** The texts of a card with icons spelt out, in field order. */
export function cardTexts(game: AnyGame, card: AnyCard): string[] {
  const texts: string[] = [];
  for (const [key, def] of Object.entries(game.fields)) {
    const value = card[key];
    if (def.kind !== 'text' || key === 'name' || typeof value !== 'string') continue;
    texts.push(plainText(value, game.icons));
  }
  return texts;
}

export function cardMeta(game: AnyGame, card: AnyCard, slug: string): PageMeta {
  const facts = cardFacts(game, card).slice(0, 2).join('. ');
  const texts = cardTexts(game, card).join(' ');
  return {
    title: `${card.name} · ${game.site.name}`,
    description: truncate([facts, texts].filter(Boolean).join('. ').replace(/\.\./g, '.'), 160),
    path: `card/${encodeURIComponent(slug)}/`,
  };
}

export function cardBody(game: AnyGame, card: AnyCard, permitted = 0, model = 0): string {
  const facts = cardFacts(game, card).map((fact) => `<li>${escapeHtml(fact)}</li>`).join('');
  const texts = cardTexts(game, card).map((text) => `<p>${escapeHtml(text)}</p>`).join('');
  return (
    `<main class="kit-static"><p><a href="${game.site.basePath}">${escapeHtml(game.site.name)}</a></p>` +
    `<h1>${escapeHtml(card.name)}</h1>${facts ? `<ul>${facts}</ul>` : ''}${texts}</main>` +
    noticeHtml(game, permitted, model)
  );
}

export function notFoundMeta(game: AnyGame): PageMeta {
  const title = `${pageTexts(game)('notFound.title')} · ${game.site.name}`;
  return { title, description: game.site.description, path: '', noindex: true };
}

export function creditsMeta(game: AnyGame): PageMeta {
  const t = pageTexts(game);
  return {
    title: `${t('credits.title')} · ${game.site.name}`,
    description: t('credits.description', { site: game.site.name }),
    path: 'credits/',
  };
}

export interface CreditLine {
  readonly title: string;
  readonly author: string;
  /** The open licence of the asset. A file shown with permission has none. */
  readonly licence?: string;
  /** In place of a licence: who allowed the site to show the file, and where that is written down. */
  readonly permission?: Permission;
  /** A model made the picture: the model, and whether it wrote the picture as code (`madeByModel` of the entry). */
  readonly madeByModel?: { readonly model: string; readonly code?: boolean };
  /** In place of a licence and of a permission: the ground the site shows the file on (`ground` of the entry). */
  readonly ground?: Ground;
  /** The line the asset asks to be credited with (`credit` in `data/sources.json`). */
  readonly credit?: string;
}

/**
 * The credits page as written at build time. What the site shows with permission stands first, under
 * its own heading, then the pictures a model made, under theirs, then the files the site shows on a
 * ground of its own, under a heading the site words: none of the three is in a list that names a
 * licence, and no file on a ground stands under the heading of the files shown with permission.
 */
export function creditsBody(game: AnyGame, credits: readonly CreditLine[]): string {
  const t = pageTexts(game);
  const line = (c: CreditLine) => (c.credit ? `<br>${escapeHtml(c.credit)}` : '');
  const item = (c: CreditLine, how: string, titles: readonly string[] = [c.title]) => `<li>${titles.map(escapeHtml).join('; ')}, ${escapeHtml(c.author)}${how}${line(c)}</li>`;
  /** Who allowed it, where that is written down, what was allowed: of a permission, or of the ruling a model's picture is shown on. */
  const allowed = (c: CreditLine, words: string) => {
    if (!c.permission) return '';
    const { by, record, terms } = c.permission;
    // A file of the repository is not served with the site: the page says where it is.
    const where = record.startsWith('https://') ? `<a href="${escapeHtml(record)}">${escapeHtml(record)}</a>` : escapeHtml(t('credits.permission.file', { file: record }));
    return `. ${escapeHtml(t(words, { by }))} (${where})${terms ? `. ${escapeHtml(terms)}` : ''}`;
  };
  const made = credits.filter(madeByModel);
  const permitted = credits.filter((c) => c.permission && !madeByModel(c));
  // Files with the same author, licence and credit line are one entry: their titles, then the line once.
  const open = creditGroups(credits.filter((c) => !c.permission && !madeByModel(c) && !onGround(c)))
    .map((group) => item(group[0]!, `, ${escapeHtml(group[0]!.licence ?? '')}`, group.map((c) => c.title)))
    .join('');
  const notOpen = permitted.map((c) => item(c, allowed(c, 'credits.permission.by'))).join('');
  // The pictures one model made the same way, with one line and on one ruling, are one entry as well.
  // The model stands where an author would: such a picture has none.
  const byModel = creditGroups(made)
    .map((group) => {
      const c = group[0]!;
      const how = t(c.madeByModel!.code ? 'credits.model.written' : 'credits.model.generated', { model: c.madeByModel!.model });
      return `<li>${group.map((member) => escapeHtml(member.title)).join('; ')}, ${escapeHtml(how)}${allowed(c, 'credits.model.ruling')}${line(c)}</li>`;
    })
    .join('');
  // The files on a ground: the author, whose the file is, the credit line and the ground, once for the
  // files that share all four. Every word of it is the site's; the kit adds the sign before the owner.
  const grounded = groundGroups(credits.filter(onGround))
    .map((group) => {
      const c = group[0]!;
      const { owner, words } = c.ground!;
      return `<li>${group.map((member) => escapeHtml(member.title)).join('; ')}, ${escapeHtml(c.author)}${owner ? `, © ${escapeHtml(owner)}` : ''}${line(c)}<br>${escapeHtml(words)}</li>`;
    })
    .join('');
  const apart =
    (notOpen ? `<section data-permission><h2>${escapeHtml(t('credits.permission.title'))}</h2><p>${escapeHtml(t('credits.permission.intro'))}</p><ul>${notOpen}</ul></section>` : '') +
    (byModel ? `<section data-model><h2>${escapeHtml(t('credits.model.title'))}</h2><p>${escapeHtml(t('credits.model.intro'))}</p><ul>${byModel}</ul></section>` : '') +
    (grounded ? `<section data-ground><h2>${escapeHtml(t(GROUND_TEXTS.title))}</h2><p>${escapeHtml(t(GROUND_TEXTS.intro))}</p><ul>${grounded}</ul></section>` : '');
  const lists = apart ? `${apart}<h2>${escapeHtml(t('credits.open'))}</h2><ul>${open}</ul>` : `<ul>${open}</ul>`;
  const counts = noticeCounts(credits);
  return (
    `<main class="kit-static"><p><a href="${game.site.basePath}">${escapeHtml(game.site.name)}</a></p>` +
    `<h1>${escapeHtml(t('credits.title'))}</h1>${lists}</main>` +
    noticeHtml(game, counts.permitted, counts.model)
  );
}

export function sitemapXml(game: AnyGame, paths: readonly string[]): string {
  const urls = paths.map((path) => `  <url><loc>${escapeHtml(pageUrl(game, path))}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** The crawlers the site asks to stay out (`robots.disallow` in the config), as the lines that name them. */
function namedCrawlers(game: AnyGame): string {
  return (game.robots?.disallow ?? []).map((name) => `User-agent: ${name}\n`).join('');
}

/**
 * Where a line ends for some reader of `robots.txt`: at a line feed, at a carriage return with or
 * without one, and at the rarer marks that a reader which splits a text into lines takes for an end
 * (a form feed, a line separator). What follows any of them in the note begins a comment line of its own.
 */
const LINE_ENDS = new Set(['\n', '\r', '\u000b', '\u000c', '\u001c', '\u001d', '\u001e', '\u0085', '\u2028', '\u2029']);

/** The lines of a text, for any reader's idea of a line. */
function linesOf(text: string): string[] {
  const lines: string[] = [];
  let line = '';
  for (let at = 0; at < text.length; at += 1) {
    const ch = text[at]!;
    if (!LINE_ENDS.has(ch)) line += ch;
    else {
      lines.push(line);
      line = '';
      if (ch === '\r' && text[at + 1] === '\n') at += 1;
    }
  }
  return [...lines, line];
}

/**
 * The site's note on the crawlers it names (`robots.note`), as the comment lines that stand above their
 * group: every line of it after a "#", so that nothing of it is read as a rule.
 */
function crawlersNote(game: AnyGame): string {
  const note = game.robots?.note?.trim();
  if (!note) return '';
  return `${linesOf(note).map((line) => (line.trim() ? `# ${line.trim()}` : '#')).join('\n')}\n`;
}

/**
 * `robots.txt`: first the crawlers the site asks to stay out, when it names any, then the kit's own lines:
 * everyone else is welcome, and here is the sitemap. A crawler keeps to the group that names it and
 * does not read on to the one for everyone.
 */
export function robotsTxt(game: AnyGame): string {
  const named = namedCrawlers(game);
  const out = named ? `${crawlersNote(game)}${named}Disallow: /\n\n` : '';
  return `${out}User-agent: *\nAllow: /\n\nSitemap: ${pageUrl(game, 'sitemap.xml')}\n`;
}

/**
 * A site that is a folder of a host (`https://<account>.github.io/<repo>/`) writes its `robots.txt` into
 * that folder, and crawlers read the one at the top of the host only. These are the lines that say the
 * same in the host's own file, for this site's folder; null for a site that has the host to itself.
 */
export function robotsForHost(game: AnyGame): string | null {
  const base = game.site.basePath;
  if (base === '/') return null;
  const named = namedCrawlers(game);
  const out = named ? `${crawlersNote(game)}${named}Disallow: ${base}\n\n` : '';
  return `${out}Sitemap: ${pageUrl(game, 'sitemap.xml')}\n`;
}

/** What the build says about `robots.txt` when no crawler will read it where it is; null when one will. */
export function robotsNote(game: AnyGame): string | null {
  const lines = robotsForHost(game);
  if (lines === null) return null;
  const { origin, basePath } = game.site;
  return (
    `robots.txt: no crawler reads it at ${origin}${basePath}robots.txt. Crawlers ask for ${origin}/robots.txt, ` +
    `the file of the site at the top of the host, and for no other; the sitemap line is not found either.\n` +
    `To have the same said there, add these lines to that file:\n\n` +
    lines
      .trimEnd()
      .split('\n')
      .map((line) => (line ? `  ${line}` : ''))
      .join('\n') +
    '\n'
  );
}

/** Puts `content` between two markers of a built page. */
export function fillBlock(html: string, start: string, end: string, content: string): string {
  const from = html.indexOf(start);
  const to = html.indexOf(end);
  if (from === -1 || to === -1 || to < from) throw new Error(`markers ${start} … ${end} not found`);
  return html.slice(0, from + start.length) + content + html.slice(to);
}

/** Together the pictures may weigh this much and still be saved for offline use ahead of time. */
export const PICTURES_AHEAD_LIMIT = 2_000_000;

/**
 * Which pictures the service worker saves right after the first visit. All of
 * them while they are few; none when they are many, because a first visit must
 * not cost megabytes nobody asked for. Then a picture is saved when it is first
 * shown, and a card whose picture cannot load is drawn without it.
 */
export function picturesSavedAhead(
  pictures: readonly { readonly file: string; readonly bytes: number }[],
  limit = PICTURES_AHEAD_LIMIT,
): string[] {
  const total = pictures.reduce((sum, picture) => sum + picture.bytes, 0);
  return total <= limit ? pictures.map((picture) => picture.file) : [];
}

/**
 * The list of what the service worker saves right after the first visit, each file once and in the
 * order given. A file may be named by two of the lists (a site icon that is also one of the game's
 * icons or one of its pictures, a preloaded font), and a worker that is handed one address twice
 * saves nothing at all: its install fails.
 */
export function savedOnFirstVisit(...lists: readonly (readonly string[])[]): string[] {
  return [...new Set(lists.flat())];
}
