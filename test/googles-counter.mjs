// The kit counts visits without cookies and in no other way: it has no setting for Google Analytics,
// loads no tag and asks no visitor. This is the search that holds a set of files to that, for the
// kit's own test of its files (test/kit.test.mjs) and for a test of a site's own that reads the
// whole repository.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

// What a file would name Google's counter with: its three hosts, the two words of its tag, the switch
// that turns it off, and an id of its form.
export const GOOGLES_COUNTER = /google-analytics\.com|googletagmanager\.com|analytics\.google\.com|\bgtag\b|\bdataLayer\b|ga-disable|\bG-[A-Z0-9]{6,}\b/;

/**
 * The two lines of the kit that name it on purpose: the one above, and the one the browser tests take
 * their words from (the sentence a test fails with when its page asks such a host, and the search
 * through the built site). Each is the line that sets the constant of this name, and no other.
 */
const ON_PURPOSE = ['test/googles-counter.mjs', 'e2e/fixtures.ts'];
const onPurpose = (file, line) => ON_PURPOSE.includes(file) && line.includes('GOOGLES_COUNTER = ');

/** Folders and files that git does not keep (`.gitignore`), and git's own folder. */
const NOT_KEPT = ['.git', 'node_modules', 'dist', 'test-results', 'playwright-report', 'visual-report', '.DS_Store'];
/** A picture or a font: no text, and never opened here. */
const NO_TEXT = /\.(png|jpe?g|webp|avif|gif|ico|bmp|woff2?|ttf|otf|eot|pdf|zip|gz)$/i;

/** Every file of the repository at `root` that git would keep, by its path from there. */
export function everyFile(root, folder = '') {
  return readdirSync(path.join(root, folder))
    .sort()
    .flatMap((name) => {
      if (NOT_KEPT.includes(name) || name.endsWith('.log')) return [];
      const relative = folder === '' ? name : `${folder}/${name}`;
      return statSync(path.join(root, relative)).isDirectory() ? everyFile(root, relative) : [relative];
    });
}

/**
 * The lines of these files that name Google's counter, each as `file:line: what it says`. A file that
 * is not there, a picture and a font are passed over. `earlier` names, for a file, the heading from
 * which on it is left as it was written (a change log's sections about the versions so far).
 */
export function namedIn(root, files, earlier = {}) {
  const named = [];
  for (const file of files) {
    const at = path.join(root, file);
    if (NO_TEXT.test(file) || !existsSync(at) || !statSync(at).isFile()) continue;
    const bytes = readFileSync(at);
    if (bytes.includes(0)) continue;
    const lines = bytes.toString('utf8').split('\n');
    const from = earlier[file] === undefined ? -1 : lines.findIndex((line) => earlier[file].test(line));
    if (earlier[file] !== undefined && from < 0) named.push(`${file}: no heading ${earlier[file]} is found, from which on the file is left as it was written`);
    (from < 0 ? lines : lines.slice(0, from)).forEach((line, index) => {
      if (GOOGLES_COUNTER.test(line) && !onPurpose(file, line)) named.push(`${file}:${index + 1}: ${line.trim().slice(0, 140)}`);
    });
  }
  return named;
}

/** How many lines of a file set the constant: one in each of the two files, and a test says when not. */
export function linesOnPurpose(root) {
  return Object.fromEntries(
    ON_PURPOSE.map((file) => {
      const at = path.join(root, file);
      const lines = existsSync(at) ? readFileSync(at, 'utf8').split('\n') : [];
      return [file, lines.filter((line) => GOOGLES_COUNTER.test(line) && onPurpose(file, line)).length];
    }),
  );
}
