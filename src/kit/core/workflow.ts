/**
 * Whether a workflow publishes the site on the word of `scripts/publish.mjs` alone.
 *
 * The workflow in `.github/workflows/` is the site's own file, and the kit's tests of its starting copy
 * do not run in a site. This rule does: every step that hands the site over or puts it out
 * (`upload-pages-artifact`, `deploy-pages`) has to wait for the output of the step that asks the script,
 * in its own `if` or in its job's.
 *
 * No YAML reader comes with the kit. A workflow is read line by line, the way GitHub's own examples are
 * written: jobs under `jobs:`, a job's keys under its name, one `- ` for each step under `steps:`. A use
 * of one of the two actions that this reading does not find in a step is a problem as well, so a file
 * written another way fails here and never passes unread.
 */

interface Line {
  number: number;
  indent: number;
  text: string;
}

interface Entry {
  key: string;
  /** The value on the key's own line and on the lines below it, as one line of text. */
  value: string;
  line: number;
  /** The lines below the key. */
  below: Line[];
}

interface Step {
  line: number;
  keys: Map<string, Entry>;
}

interface Job {
  name: string;
  keys: Map<string, Entry>;
  steps: Step[];
}

const USED = /(?:^|\/)(upload-pages-artifact|deploy-pages)@/;
const NAMED = /[\w.-]+\/(upload-pages-artifact|deploy-pages)@/;
const ASKS = /\bnode\s+(?:\.\/)?scripts\/publish\.mjs\b/;

/** A line without its comment: a `#` at the start, or after a space and outside quotes. */
function withoutComment(line: string): string {
  let quote = '';
  for (let at = 0; at < line.length; at++) {
    const char = line[at]!;
    if (quote) {
      if (char === quote) quote = '';
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '#' && (at === 0 || /\s/.test(line[at - 1]!))) return line.slice(0, at);
  }
  return line;
}

function unquoted(value: string): string {
  const text = value.trim();
  return text.length > 1 && (text[0] === '"' || text[0] === "'") && text.at(-1) === text[0] ? text.slice(1, -1) : text;
}

/** The lines that say something, each with its depth. */
function linesOf(workflow: string): Line[] {
  return workflow
    .split(/\r?\n/)
    .map((raw, index) => {
      const text = withoutComment(raw).trimEnd();
      return { number: index + 1, indent: text.length - text.trimStart().length, text: text.trim() };
    })
    .filter((line) => line.text !== '');
}

/**
 * The keys of a mapping: `lines` are everything below its head. The first line says how deep the keys
 * stand; what stands deeper, and a list that stands as deep as its key, belongs to the key above.
 */
function entriesOf(lines: Line[]): Entry[] {
  const entries: Entry[] = [];
  const indent = lines[0]?.indent ?? 0;
  for (const line of lines) {
    const found = line.indent <= indent && !line.text.startsWith('-') ? /^(["']?)([\w.-]+)\1\s*:(?:\s+(.*))?$/.exec(line.text) : null;
    if (found) entries.push({ key: found[2]!, value: (found[3] ?? '').trim(), line: line.number, below: [] });
    else entries.at(-1)?.below.push(line);
  }
  for (const entry of entries) {
    const first = /^[|>][+-]?$/.test(entry.value) ? '' : entry.value;
    entry.value = [first, ...entry.below.map((line) => line.text)].join(' ').trim();
  }
  return entries;
}

/** The steps of a job: each begins with a `- ` as deep as the first one's. */
function stepsOf(lines: Line[]): Step[] {
  const steps: Line[][] = [];
  const indent = lines[0]?.indent ?? 0;
  for (const line of lines) {
    const dash = line.indent === indent ? /^-\s+/.exec(line.text) : null;
    // The step's keys stand where its first key does, after the dash.
    if (dash) steps.push([{ number: line.number, indent: indent + dash[0].length, text: line.text.slice(dash[0].length) }]);
    else steps.at(-1)?.push(line);
  }
  return steps.map((own) => ({ line: own[0]!.number, keys: new Map(entriesOf(own).map((entry) => [entry.key, entry])) }));
}

function jobsOf(workflow: string): Job[] {
  const lines = linesOf(workflow);
  const start = lines.findIndex((line) => line.indent === 0 && /^jobs\s*:$/.test(line.text));
  if (start < 0) return [];
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.indent === 0);
  return entriesOf(end < 0 ? rest : rest.slice(0, end)).map((job) => {
    const keys = new Map(entriesOf(job.below).map((entry) => [entry.key, entry]));
    return { name: job.key, keys, steps: stepsOf(keys.get('steps')?.below ?? []) };
  });
}

/** The parts of a condition that must all hold: what stands between `&&`, outside every bracket. */
function mustAllHold(condition: string): string[] {
  let text = condition.trim();
  const wrapped = /^\$\{\{([\s\S]*)\}\}$/.exec(text);
  if (wrapped) text = wrapped[1]!.trim();
  const parts: string[] = [];
  let depth = 0;
  let quoted = false;
  let from = 0;
  for (let at = 0; at < text.length; at++) {
    const char = text[at];
    if (char === "'") quoted = !quoted;
    else if (quoted) continue;
    else if (char === '(') depth++;
    else if (char === ')') depth--;
    else if (depth === 0 && text.startsWith('&&', at)) {
      parts.push(text.slice(from, at));
      from = at + 2;
    }
  }
  parts.push(text.slice(from));
  return parts.flatMap((part) => {
    const one = part.trim();
    // A part that is one pair of brackets is read without them: "(a && b)" holds only when both do.
    if (one.startsWith('(') && one.endsWith(')')) {
      let open = 0;
      let whole = true;
      for (let at = 0; at < one.length - 1 && whole; at++) {
        if (one[at] === '(') open++;
        else if (one[at] === ')') open--;
        whole = open > 0;
      }
      if (whole) return mustAllHold(one.slice(1, -1));
    }
    return [one.replace(/\s+/g, ' ')];
  });
}

function needsOf(job: Job): string[] {
  return (job.keys.get('needs')?.value ?? '')
    .replace(/[[\],]/g, ' ')
    .split(/\s+/)
    .filter((name) => name !== '-')
    .map((name) => unquoted(name))
    .filter(Boolean);
}

/** The ids of the steps of a job that ask the script, each with its place among the steps. */
function asking(job: Job): Map<string, number> {
  const ids = new Map<string, number>();
  job.steps.forEach((step, index) => {
    const id = unquoted(step.keys.get('id')?.value ?? '');
    if (ASKS.test(step.keys.get('run')?.value ?? '')) ids.set(id, index);
  });
  return ids;
}

/** Whether an output of a job is the script's answer: its own step's, or handed on from a job it needs. */
function isAnswer(jobs: Job[], job: Job, output: string, seen = new Set<string>()): boolean {
  if (seen.has(`${job.name}.${output}`)) return false;
  seen.add(`${job.name}.${output}`);
  const written = entriesOf(job.keys.get('outputs')?.below ?? []).find((entry) => entry.key === output);
  const value = /^\$\{\{\s*([\s\S]*?)\s*\}\}$/.exec(unquoted(written?.value ?? ''))?.[1] ?? '';
  const own = /^steps\.([\w-]+)\.outputs\.publish$/.exec(value);
  if (own) return asking(job).has(own[1]!);
  const handed = /^needs\.([\w-]+)\.outputs\.([\w-]+)$/.exec(value);
  if (!handed || !needsOf(job).includes(handed[1]!)) return false;
  const from = jobs.find((other) => other.name === handed[1]);
  return from !== undefined && isAnswer(jobs, from, handed[2]!, seen);
}

/** What to do about a problem, for whoever reads the failing test. */
export const PUBLISH_HOW =
  "Give the step that runs scripts/publish.mjs an id, and a step that publishes (after it, in the same job) `if: steps.<id>.outputs.publish == 'true'`. " +
  'In another job: hand the answer on as an output of the first job (`<output>: ${{ steps.<id>.outputs.publish }}`), ' +
  "and give the job that publishes `needs: <job>` and `if: needs.<job>.outputs.<output> == 'true'`. " +
  'More may be asked with `&&`; with `||` the site would go out on something else. ' +
  'The check reads `jobs:`, a job\'s `steps:` and one `- ` for each step, with `uses:` on a line of its own.';

/**
 * What is wrong with one workflow, in words; nothing when every step that publishes waits for the script.
 * `name` is the file's, for the messages.
 */
export function publishProblems(workflow: string, name = 'the workflow'): string[] {
  const problems: string[] = [];
  const jobs = jobsOf(workflow);
  const read = new Set<number>();
  for (const job of jobs) {
    const asks = asking(job);
    const ofJob = job.keys.has('if') ? mustAllHold(unquoted(job.keys.get('if')!.value)) : [];
    job.steps.forEach((step, index) => {
      const uses = step.keys.get('uses');
      const action = uses ? USED.exec(unquoted(uses.value))?.[1] : undefined;
      if (!uses || !action) return;
      read.add(uses.line);
      const ofStep = step.keys.has('if') ? mustAllHold(unquoted(step.keys.get('if')!.value)) : [];
      const waits =
        ofStep.some((part) => {
          const own = /^steps\.([\w-]+)\.outputs\.publish ?== ?'true'$/.exec(part);
          return own !== null && asks.has(own[1]!) && asks.get(own[1]!)! < index;
        }) ||
        [...ofStep, ...ofJob].some((part) => {
          const handed = /^needs\.([\w-]+)\.outputs\.([\w-]+) ?== ?'true'$/.exec(part);
          if (!handed || !needsOf(job).includes(handed[1]!)) return false;
          const from = jobs.find((other) => other.name === handed[1]);
          return from !== undefined && isAnswer(jobs, from, handed[2]!);
        });
      if (waits) return;
      problems.push(`${name}, line ${uses.line}: ${action} in the job "${job.name}" does not wait for scripts/publish.mjs`);
    });
  }
  // What names one of the two actions and was not read as the `uses` of a step: fail, never pass unread.
  for (const line of linesOf(workflow)) {
    const action = NAMED.exec(line.text)?.[1];
    if (!action || read.has(line.number)) continue;
    problems.push(`${name}, line ${line.number}: ${action} is named where this check reads no step of a job`);
  }
  return problems;
}
