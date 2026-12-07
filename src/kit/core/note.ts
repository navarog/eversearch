/**
 * The note on a card's texts in another language than the first: which of them the note names, and
 * the address a correction is suggested at.
 *
 * A language's file may say of each text of a card what it is from (`"$from"`), in words of the
 * site's own. The site says which of its words mean the printed edition (`note.printed` in the
 * config). The note names every other text the file has: one from a word that is not on that list,
 * and one the file says nothing of. A card whose texts are all the printed edition's has no note.
 *
 * A correction is an issue on the site's repository, opened with the fields of a form filled in
 * from the address. The address is put together when the button is pressed and is held by no
 * element of the page: it names the language, the card and the text that is shown.
 */
import type { TranslatedText } from './i18n.ts';

/** What a site says of its note (`note` in the config). All of it may be left out. */
export interface NoteConfig {
  /**
   * The words of the site's language files (`"$from"`) that mean the printed edition. A text from
   * one of them is not named by the note. Left out: no word does, and the note names every text
   * the file has.
   */
  readonly printed?: readonly string[];
  /**
   * Where a visitor suggests a better wording: an issue form of the site's repository on GitHub.
   * Left out: the note has no button for it.
   */
  readonly corrections?: CorrectionsConfig;
}

export interface CorrectionsConfig {
  /** The repository, as `<owner>/<name>`. */
  readonly repository: string;
  /** The file of the issue form in `.github/ISSUE_TEMPLATE/`. Left out: `translation.yml`. */
  readonly template?: string;
}

/** A repository as GitHub names one: `<owner>/<name>`. */
export const REPOSITORY = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\/[A-Za-z0-9._-]+$/;
/** The file of an issue form: a name with `.yml` or `.yaml`, and no folder. */
export const FORM_FILE = /^[A-Za-z0-9._-]+\.ya?ml$/;
export const FORM_DEFAULT = 'translation.yml';
/** The address of a correction stays under this many characters: the text shown is left out where it would not. */
export const ADDRESS_LIMIT = 2000;

/** The texts the note names, and whether the card has a text of the printed edition beside them. */
export function noteRows(texts: readonly TranslatedText[], printed: readonly string[] = []): { readonly rows: readonly TranslatedText[]; readonly printed: boolean } {
  const isPrinted = (text: TranslatedText) => text.from !== undefined && printed.includes(text.from);
  return { rows: texts.filter((text) => !isPrinted(text)), printed: texts.some(isPrinted) };
}

/** What a correction is about. */
export interface Correction {
  /** The language the text is shown in. */
  readonly language: string;
  /** The card's id. */
  readonly card: string;
  /** The card's name in the first language, for the issue's title. */
  readonly name: string;
  /** Which text of the card: its label in the first language, for whoever reads the issue. */
  readonly field: string;
  /** The text as it is shown. */
  readonly current: string;
}

/**
 * The address of a new issue with the form's fields filled in: `language`, `card`, `field` and
 * `current` are the `id`s of the form's fields. The text shown is left out where the address would
 * not stay under `ADDRESS_LIMIT` characters with it.
 */
export function correctionAddress(to: CorrectionsConfig, about: Correction): string {
  const address = (fields: Readonly<Record<string, string>>) =>
    `https://github.com/${to.repository}/issues/new?${new URLSearchParams({ template: to.template ?? FORM_DEFAULT, ...fields }).toString()}`;
  const fields = { title: `[${about.language}] ${about.name}`, language: about.language, card: about.card, field: about.field };
  const whole = address({ ...fields, current: about.current });
  return whole.length < ADDRESS_LIMIT ? whole : address(fields);
}
