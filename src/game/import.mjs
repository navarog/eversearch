#!/usr/bin/env node
// Copies the card data in from the card data repository (everdell-data) and
// records which commit it came from. Nothing in data/cards.json is typed by hand:
//
//   npm run data:pull -- <path to everdell-data>
//
// The card data repository is where the publisher's documents are read and
// the entries are written, each against its document. It is not public. So
// the record written here also lists the documents themselves, which anyone
// can download and compare: address, day, size and SHA-256 of each. The list
// is the data repository's list of sources, whole: the entries name some of
// its documents, and the others are rulebooks that it used for counts, for
// rules of the game and for checks, or lists without having used them. The
// note written with the list says how many of each, counted here.
//
// It writes
//   data/cards.json            the entries, in the kit's flat form (src/game/transform.ts)
//   data/everdell-data.json    where they came from: the publisher's documents (address, the
//                              day each was downloaded, size, SHA-256), the commit of the
//                              data repository and its date, file checksums, counts, and
//                              the checksums of the three files written here and of the
//                              list of documents (tests compare them: an entry or an
//                              address edited by hand does not pass)
//   data/expected-counts.json  the counts the data repository's own tests hold the data to
//   src/game/generated.ts      the link tokens with their names, and the source documents
// then the schema, and it ends with the data check. A changed or vanished id
// stops there: ids are for ever, and "npm run data:accept" is a decision.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchedDays } from './fetched.ts';
import { buildSite } from './transform.ts';
import { othersUse } from './used.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const allowDirty = args.includes('--allow-dirty');
const from = args.find((arg) => !arg.startsWith('--'));
if (!from) {
  console.error('usage: npm run data:pull -- <path to everdell-data> [--allow-dirty]');
  process.exit(2);
}
const repo = path.resolve(from);
const git = (...command) => execFileSync('git', ['-C', repo, ...command], { encoding: 'utf8' }).trim();

const FILES = ['data/cards.json', 'data/other.json', 'sources.json', 'test/expected-counts.json'];
const dirty = git('status', '--porcelain', '--', ...FILES);
if (dirty && !allowDirty) {
  console.error(`the data repository has uncommitted changes in:\n${dirty}\nCommit them there first: the site records a commit.`);
  process.exit(1);
}
const read = (relative) => readFileSync(path.join(repo, relative));
const json = (relative) => JSON.parse(read(relative).toString('utf8'));
const write = (relative, text) => writeFileSync(path.join(root, relative), text);
const pretty = (value) => `${JSON.stringify(value, null, 2)}\n`;

// The site's own record of the cards' pictures (data/art.json, which is not the data repository's): a
// card's picture is the widest of its files. The build leaves the name out of every card while the
// switch for the art is off (src/game/shown.ts).
const artFile = path.join(root, 'data/art.json');
const art = existsSync(artFile) ? JSON.parse(readFileSync(artFile, 'utf8')).cards : {};
const pictures = Object.fromEntries(
  Object.entries(art).map(([id, card]) => [id, Object.entries(card.files).sort((a, b) => b[1].width - a[1].width)[0][0]]),
);

const site = buildSite({ city: json('data/cards.json'), other: json('data/other.json'), sources: json('sources.json') }, pictures);

// The days the publisher's documents were fetched: the earliest and the latest day in the data
// repository's list of sources. The page says "as the publisher's documents stood on …" with one day when
// both are the same, and "between … and …" when they are not: one day would be untrue of the documents
// fetched on another. The day of the commit will not do either: a commit that renames an id reads no
// document.
let documentsFetched;
try {
  documentsFetched = fetchedDays(json('sources.json').sources);
} catch (error) {
  console.error(`sources.json of the data repository: ${error.message}`);
  process.exit(1);
}

// The publisher's documents, as the data repository's list of sources has them: what a reader without
// the data repository can download and compare. A document that is a web page has no pages, and its
// SHA-256 is of the page as it was saved that day (such a page is not the same bytes twice).
const documents = json('sources.json').sources.map((source) => ({
  id: source.id,
  title: source.title,
  url: source.url,
  ...(source.linkedFrom ? { linkedFrom: source.linkedFrom } : {}),
  fetched: source.fetched,
  bytes: source.bytes,
  sha256: source.sha256,
  pages: source.pages ?? null,
}));
// The list is a copy, and without the data repository nothing tells a copy from a value typed over it.
// So its checksum is written beside it, as for the three files: test/publish.test.mjs computes it again.
const documentsWritten = createHash('sha256').update(JSON.stringify(documents)).digest('hex');

// What the list is to the entries, for the note: the documents an entry names as the one it comes from,
// and what the data repository says the others were used for ("usedFor" of a source there): counts of
// cards, rules of the game and checks, or "Not used for the data". Words that name no count and do
// not say that stop the import (used.ts).
const cited = new Set(site.cards.map((card) => card.doc));
let others;
try {
  others = othersUse(json('sources.json').sources, cited);
} catch (error) {
  console.error(`sources.json of the data repository: ${error.message}`);
  process.exit(1);
}
const named = (ids) => ids.map((id) => `"${id}"`).join(', ');
const othersSay =
  others.notUsed.length > 0
    ? `${others.counts.length} for counts of cards, for rules of the game and for checks, and ${others.notUsed.length} not for the data (${named(others.notUsed)}), listed for reference`
    : 'for counts of cards, for rules of the game and for checks';

const literal = (value) => JSON.stringify(value, null, 2);
const generated = `/**
 * Written by src/game/import.mjs from the card data. Do not edit: run
 * "npm run data:pull -- <path to everdell-data>" instead.
 */

/** The values of the field \`with\`: colours, kinds, then every card that takes part in a link. */
export const WITH_TOKENS = ${literal(site.withTokens)} as const;

/** The values of the field \`names\`: what some entry's text names. */
export const NAMES_TOKENS = ${literal(site.namesTokens)} as const;

/** The values of the field \`of\`: the cards that have other versions. */
export const OF_TOKENS = ${literal(site.ofTokens)} as const;

/** The name of the card behind each card token. */
export const LINK_NAMES: Readonly<Record<string, string>> = ${literal(site.linkNames)};

/** The publisher's documents: the ones the entries cite, and the rulebooks the site quotes. */
export const DOCUMENTS: Readonly<Record<string, { readonly title: string; readonly url: string; readonly pages: number | null }>> = ${literal(site.documents)};
`;

// What is written here, by file. test/everdell.test.mjs holds the files to these checksums.
const written = {
  'data/cards.json': pretty({ $schema: './cards.schema.json', cards: site.cards }),
  'data/expected-counts.json': pretty(json('test/expected-counts.json')),
  'src/game/generated.ts': generated,
};
for (const [file, text] of Object.entries(written)) write(file, text);
write(
  'data/everdell-data.json',
  pretty({
    note:
      'Where data/cards.json comes from. Written by src/game/import.mjs; do not edit. ' +
      'The card data repository ("repository") is not public: "commit", "committed" and "files" name a state of it for those who have it. ' +
      'What anyone can check is in "documents": the publisher\'s own documents that the data repository lists as its sources, each with its address, the day it was downloaded ("fetched"), its size and its SHA-256. ' +
      `An entry of data/cards.json names its document ("doc") and the page of the PDF ("page"): the entries name ${cited.size} of the ${documents.length} documents. ` +
      `Of the other ${others.counts.length + others.notUsed.length}, the data repository says what each was used for: ${othersSay}. ` +
      'A document without pages is a web page: its SHA-256 is of the page as it was saved that day, and a later download is not the same bytes. ' +
      '"documentsFetched" is the earliest and the latest of those days: the note on the site says "as the publisher\'s documents stood on" that day. ' +
      '"documentsWritten" is the SHA-256 of the list as it was written (JSON.stringify of "documents"): a test computes it again, so an address, a size or a checksum changed by hand does not pass.',
    repository: 'everdell-data',
    commit: git('rev-parse', 'HEAD'),
    committed: git('log', '-1', '--format=%cI'),
    uncommittedChanges: Boolean(dirty),
    documentsFetched,
    documents,
    documentsWritten,
    files: Object.fromEntries(FILES.map((file) => [file, createHash('sha256').update(read(file)).digest('hex')])),
    entries: {
      city: json('data/cards.json').cards.length,
      other: json('data/other.json').cards.length,
      promos: json('data/cards.json').promos.length,
      all: site.cards.length,
    },
    written: Object.fromEntries(Object.entries(written).map(([file, text]) => [file, createHash('sha256').update(text).digest('hex')])),
  }),
);

const run = (...command) => {
  const result = spawnSync(process.execPath, command, { cwd: root, stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
};
console.log(`${site.cards.length} entries from everdell-data at ${git('rev-parse', '--short', 'HEAD')}, ${site.withTokens.length} link tokens`);
run('scripts/data.mjs', 'schema');
run('scripts/data.mjs', 'check');
