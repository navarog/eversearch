/**
 * The choice of languages, for a site that has more than one: a button in the header, beside the
 * theme, and a list that opens from it.
 *
 * The list is made for many languages. It has a box to type in, which looks through each language's
 * own name, its name in the site's first language and its code. The visitor's languages stand first:
 * the one in use, the ones the browser asks for, and the site's first, always. Then every language
 * by its own name, each with its name in the first language beside it, so that a name in a script
 * the device cannot draw can still be told. In two columns the rows read across, then down: reading
 * on is scrolling one way. There are no flags: a language is not a country.
 *
 * It is the browser's own <dialog>: the focus stays in it, Esc closes it and the focus goes back to
 * the button. Each row is a link to the page as it is, in that language (`hreflang`): a plain click
 * picks the language here, anything else is the browser's business.
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useKit } from '../app/context.tsx';
import { countEvent } from '../app/count.ts';
import { languageDir, matchLanguage } from '../core/language.ts';
import { fold } from '../core/text.ts';
import { placeHref } from '../core/url.ts';
import { en } from '../i18n/en.ts';
import { useClickBeside } from './beside.ts';
import { Icon } from './CardParts.tsx';

interface Row {
  readonly code: string;
  /** What the language calls itself. */
  readonly own: string;
  /** What the site's first language calls it. */
  readonly other: string;
  readonly dir: 'ltr' | 'rtl';
  readonly partial: boolean;
}

/** The languages of the site as the list names them, in the config's order. */
function useRows(): readonly Row[] {
  const { game, first } = useKit();
  return useMemo(() => {
    const kit: Readonly<Record<string, string>> = en;
    return game.languages.map((code) => {
      const key = `language.${code}`;
      return {
        code,
        own: game.texts[code]?.[key] ?? kit[key] ?? code,
        other: first.has(key) ? first(key) : code,
        dir: languageDir(game, code),
        partial: game.languageSettings?.[code]?.partial === true,
      };
    });
  }, [game, first]);
}

/** The button in the header. It says the language in use: by its name, or, beside the site's mark on a narrow screen, by its code. */
export function LanguagePicker() {
  const { game, t, language } = useKit();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const rows = useRows();
  const mark = game.marks?.language;
  const current = rows.find((row) => row.code === language);
  return (
    <>
      <button
        ref={button}
        type="button"
        className={mark ? 'kit-button kit-language kit-language--marked' : 'kit-button kit-language'}
        data-language-button
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (KIT_COUNT && countEvent('language-opened'), setOpen(true))}
      >
        {mark ? (
          // The mark says what the words beside it say: it is not read out a second time.
          <span className="kit-language__mark" aria-hidden="true">
            <Icon token={mark} />
          </span>
        ) : null}
        <span className="kit-visually-hidden">{t('language.label')}: </span>
        <span className="kit-language__name">{current?.own ?? language}</span>
        <span className="kit-language__code">{language}</span>
      </button>
      {open ? <LanguageList rows={rows} button={button} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

interface LanguageListProps {
  rows: readonly Row[];
  button: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}

function LanguageList({ rows, button, onClose }: LanguageListProps) {
  const { game, t, first, language, setLanguage, store } = useKit();
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const beside = useClickBeside(dialog, onClose);
  const searchId = useId();
  const yoursId = useId();
  const allId = useId();
  const [typed, setTyped] = useState('');
  const rtl = t.dir === 'rtl';

  useEffect(() => {
    const element = dialog.current!;
    const opener = button.current;
    // Where there is room the list opens under the button, its far edge on the button's: the style
    // sheet reads the two distances. On a narrow screen it is a sheet at the foot and reads neither.
    const place = () => {
      const box = opener?.getBoundingClientRect();
      if (!box) return;
      element.style.setProperty('--kit-languages-top', `${Math.round(box.bottom + 6)}px`);
      // The far edge is measured from where the list itself stands with no distance at all: the room a
      // browser keeps for the page's scroll bar is no part of it, and no part of the window's width either.
      element.style.setProperty('--kit-languages-end', '0px');
      const edge = element.getBoundingClientRect();
      const end = rtl ? box.left - edge.left : edge.right - box.right;
      // The button is not the last thing in the header, and a window may be little wider than the
      // list: with its far edge on the button's the list would begin outside the window, where nothing
      // scrolls to it. Its near edge stays inside, and the list stands as near the button's edge as
      // that allows.
      const room = (rtl ? document.documentElement.clientWidth - edge.right : edge.left) - 8;
      element.style.setProperty('--kit-languages-end', `${Math.max(8, Math.min(Math.round(end), Math.floor(room)))}px`);
    };
    element.showModal();
    document.documentElement.classList.add('kit-modal-open');
    place();
    // With a keyboard at hand the box to type in has the focus. Under a finger it would call up the
    // phone's keyboard over half of the list: there the focus is on the language in use.
    const typing = matchMedia('(pointer: fine)').matches;
    (typing ? search.current : (element.querySelector<HTMLElement>('a[aria-current="true"]') ?? search.current))?.focus({ preventScroll: true });
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('resize', place);
      element.close();
      document.documentElement.classList.remove('kit-modal-open');
      // Back to the button, where the browser has not done so itself.
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [button, rtl]);

  // The visitor's languages: the one in use, what the browser asks for, and the site's first, always.
  const yours = useMemo(() => {
    const asked = (navigator.languages ?? []).map((want) => matchLanguage(game.languages, want));
    const codes = [...new Set([language, ...asked.filter((code) => code !== undefined), game.languages[0]])];
    return codes.flatMap((code) => rows.find((row) => row.code === code) ?? []);
  }, [game, language, rows]);
  // Every language by its own name. English has no rule of its own for the order of letters: it sorts
  // by the order all languages share, which keeps each script together whatever the page is in.
  const all = useMemo(() => {
    const order = new Intl.Collator('en');
    return [...rows].sort((a, b) => order.compare(a.own, b.own) || (a.code < b.code ? -1 : 1));
  }, [rows]);
  const asked = fold(typed.trim());
  const found = asked === '' ? null : all.filter((row) => fold(row.own).includes(asked) || fold(row.other).includes(asked) || row.code.toLowerCase().includes(asked));

  const place = store.get();
  const hrefOf = (code: string) => placeHref(game, place.route.name === 'notFound' ? { name: 'grid' } : place.route, { ...place.view, lang: code });
  const choose = (code: string) => {
    setLanguage(code);
    onClose();
  };
  const list = (shown: readonly Row[]) =>
    shown.map((row) => (
      <li key={row.code}>
        <a
          className="kit-languages__row"
          href={hrefOf(row.code)}
          hrefLang={row.code}
          data-language={row.code}
          aria-current={row.code === language ? 'true' : undefined}
          onClick={(event) => {
            // Leave "open in a new tab" and the like to the browser.
            if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            choose(row.code);
          }}
        >
          <span className="kit-languages__own" lang={row.code} dir={row.dir}>
            {row.own}
          </span>
          {row.other !== row.own ? (
            <span className="kit-languages__other" lang={first.language} dir={first.dir}>
              {row.other}
            </span>
          ) : null}
          {row.partial ? <span className="kit-languages__tag">{t('language.partial')}</span> : null}
        </a>
      </li>
    ));

  return (
    // A dialog is where Esc, the arrow keys and a click on the dimmed page around it belong; Esc arrives as "cancel".
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={dialog}
      className="kit-languages"
      aria-label={t('language.label')}
      data-languages
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onPointerDown={beside.onPointerDown}
      onClick={beside.onClick}
      onKeyDown={(event) => {
        // The arrows walk the rows in the order they are read; up from the first row is the box to type in.
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const links = [...event.currentTarget.querySelectorAll<HTMLElement>('a[data-language]')];
        const at = links.indexOf(document.activeElement as HTMLElement);
        let to: HTMLElement | null | undefined;
        if (event.key === 'ArrowDown') to = links[at + 1];
        else if (event.key === 'ArrowUp') to = at > 0 ? links[at - 1] : at === 0 ? search.current : undefined;
        else if (event.key === 'Home' && at !== -1) to = links[0];
        else if (event.key === 'End' && at !== -1) to = links.at(-1);
        else return;
        if (!to) return;
        event.preventDefault();
        to.focus();
      }}
    >
      <div className="kit-languages__bar">
        <label className="kit-visually-hidden" htmlFor={searchId}>
          {t('language.search')}
        </label>
        <input
          ref={search}
          id={searchId}
          className="kit-languages__search"
          type="search"
          value={typed}
          placeholder={t('language.search')}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => setTyped(event.target.value)}
          onKeyDown={(event) => {
            // Enter takes the first language that is left.
            if (event.key !== 'Enter' || !found || found.length === 0) return;
            event.preventDefault();
            choose(found[0]!.code);
          }}
        />
        <button type="button" className="kit-button" data-languages-close onClick={onClose}>
          <span aria-hidden="true">✕</span> {t('dialog.close')}
        </button>
      </div>
      <div className="kit-languages__lists">
        {found === null ? (
          <>
            <h2 className="kit-languages__group" id={yoursId}>
              {t('language.yours')}
            </h2>
            <ul aria-labelledby={yoursId} data-languages-group="yours">
              {list(yours)}
            </ul>
            <h2 className="kit-languages__group" id={allId}>
              {t('language.all')}
            </h2>
            <ul aria-labelledby={allId} data-languages-group="all">
              {list(all)}
            </ul>
          </>
        ) : found.length > 0 ? (
          <ul aria-label={t('language.all')} data-languages-group="found">
            {list(found)}
          </ul>
        ) : null}
        {/* Always in the page, so that a screen reader is told when nothing is left. */}
        <p className="kit-languages__none" role="status">
          {found !== null && found.length === 0 ? t('language.none') : ''}
        </p>
      </div>
    </dialog>
  );
}
