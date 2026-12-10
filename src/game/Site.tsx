/**
 * The parts of the page that are this site's own, drawn beside the kit's:
 *
 *   under the header   the game switch, "Reset", "works with", the note on what is missing
 *   above the footer   on the credits page the publisher's documents, each with its checksum, and
 *                      the card lists made by players that some printed values are from;
 *                      on every page what goes together, with the rulebook pages that say so
 *
 * They are not in the kit's tree. The kit has places for a site's parts, and
 * these parts stand in none of them (CLAUDE.md, "Three games in the kit's one
 * list"); the one part that does, the line for the publisher in the footer,
 * is in parts.tsx. So they read and change the view through the address: see
 * bridge.ts. And they have their words from speak.ts, in the language the kit shows: every text, each
 * number of a sentence and each day is written as that language writes it, and no mark of a sentence
 * (a comma between two names, a colon after a label) is typed here.
 *
 * All of them are in the page on every page. Which of them shows is the style sheet's to say, by what
 * the kit has drawn (theme.css, "which of the site's parts show"): the parts under the header where the
 * kit has its search box, the documents and the players' lists where it has its credits. A part then comes and goes in the step
 * in which the kit's page changes, and the kit notes a place, and puts the page back to it, on a page of
 * one shape. Drawn or left out by the address, a part would change a moment before the kit does on Back
 * and Forward (bridge.ts hears of them first), and the place the kit notes would be of a page that is
 * already another.
 */
import { useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import cardData from '../../data/cards.json';
// By name: the bundler then ships these three values (the documents, the days, the count) and not the
// record around them (the commit the entries were copied from, the checksums of the files the import
// writes), which is for a reader of the repository and for the tests.
import { documents, documentsFetched, entries } from '../../data/everdell-data.json';
import type { AnyCard } from '../kit/core/define.ts';
import type { Translator } from '../kit/core/i18n.ts';
import { placeHref } from '../kit/core/url.ts';
import { EMPTY_VIEW, type ViewState } from '../kit/core/view.ts';
import { boxesOf, chosenIn, currentView, getSnapshot, keep, kitGame, navigate, subscribe } from './bridge.ts';
import type { Card, GameId } from './config.ts';
import { fetchedDay, fetchedWhen } from './fetched.ts';
import { ART_SHOWN } from './shown.ts';
import { DOCUMENTS, WITH_TOKENS } from './generated.ts';
import { entryIndex, isClassToken } from './index.ts';
import { START, START_VIEW, isStart } from './kept.ts';
import { PLAYERS_BOXES, PLAYERS_FIELDS, PLAYERS_LISTS, type PlayersBox } from './players.ts';
import { apart, linkWords, ofRecord, spoken, subscribeLanguage, wordsOf, type Words } from './speak.ts';
import { tell, tellGame, telling } from './tell.ts';
import { GAMES } from './transform.ts';

const cards = (cardData as unknown as { cards: readonly Card[] }).cards;
const index = entryIndex(cards as unknown as readonly AnyCard[]);

/** The words of a part: those of the language shown, and what a link's token is called in it. */
interface Said extends Words {
  /** A card by its name in the language's card texts, a kind or a colour by the language's text. */
  name(token: string): string;
}

/**
 * The words of the language the kit shows. A part asks for them as it is drawn, and is drawn again
 * when the language changes or its card texts come in (speak.ts).
 */
function useWords(): Said {
  const { language, cards: texts } = useSyncExternalStore(subscribeLanguage, spoken);
  return useMemo(() => {
    const own = wordsOf(language);
    const name = (token: string) => {
      const card = index.byToken.get(token);
      const there = card ? texts?.[card.id]?.name : undefined;
      return linkWords(own.t, token, card ? (typeof there === 'string' ? there : card.name) : undefined);
    };
    return { ...own, name };
  }, [language, texts]);
}

/** When the publisher's documents were fetched, as the data repository records it: not the day of its last commit. */
const readOn = (t: Translator) => fetchedWhen(documentsFetched, t);
/**
 * The record's documents that an entry names as the one it comes from (`doc`). The words over the list
 * count them and name each by its title in the record, which is the title of its row. They point at no
 * other part of the page for them: under the list `About` links rulebooks that no entry cites, so "the
 * ones linked at the foot of the page" would be more documents than these.
 */
const cited = documents.filter((doc) => cards.some((card) => card.doc === doc.id));

const perGame = (id: GameId) => cards.filter((card) => card.game === id);
const TOTALS = Object.fromEntries(GAMES.map((id) => [id, perGame(id).length])) as Record<GameId, number>;

/**
 * A link that stays in the app on a plain click, and is a real address for
 * everything else. The address is worked out again at the click: the search
 * box may hold words the address does not have yet.
 */
function inApp(href: () => string, then?: () => void) {
  return {
    href: href(),
    onClick(event: React.MouseEvent<HTMLAnchorElement>) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      navigate(href());
      then?.();
    },
  };
}

const listHref = (view: ViewState) => placeHref(kitGame, { name: 'grid' }, view);
/**
 * The language as the address names it, for a view that begins anew: where the kit carries the
 * language in the address, a link of the site's own carries it on.
 */
const inLanguage = (): Pick<ViewState, 'lang'> => {
  const { lang } = currentView();
  return lang === undefined ? {} : { lang };
};
/**
 * The parts of the credits page that an address names: the list of the publisher's documents, and what
 * the page says of the card lists made by players.
 */
const DOCUMENTS_ID = 'documents';
const PLAYERS_ID = 'players-lists';
const partHref = (id: string) => `${placeHref(kitGame, { name: 'credits' }, { ...EMPTY_VIEW, ...inLanguage() })}#${id}`;
const documentsHref = () => partHref(DOCUMENTS_ID);
const playersHref = () => partHref(PLAYERS_ID);

// ------------------------------------------------------------ the game switch

function Switch({ chosen }: { chosen: GameId | null }) {
  const { t } = useWords();
  return (
    <nav className="es-switch" aria-label={t('es.switch.label')} data-chosen={chosen ?? ''} data-languages={kitGame.languages.length > 1 ? '' : undefined}>
      <ul>
        {GAMES.map((id) => {
          // Another game is another list: the search words stay, the filters of the game that is left do not.
          // The game is shown with every box, and that is what the browser keeps: the visitor chose it here.
          const view = (): ViewState => ({ ...EMPTY_VIEW, ...inLanguage(), q: currentView().q, chips: { game: [id] } });
          const chose = () => {
            tellGame(id);
            keep({ game: id, boxes: [] });
            window.scrollTo(0, 0);
          };
          return (
            <li key={id}>
              <a className="es-switch__game" data-game={id} aria-current={chosen === id ? 'true' : undefined} {...inApp(() => listHref(view()), chose)}>
                <span className="es-switch__name">{t(`value.game.${id}`)}</span>
                {/* The number in an element of its own: in the header's row it stands without the word (theme.css). */}
                <span className="es-switch__count">{rich(t('es.switch.count'), { count: t.number(TOTALS[id]) })}</span>
              </a>
            </li>
          );
        })}
      </ul>
      {chosen ? null : (
        <p className="es-switch__hint" data-all-games>
          {t('es.switch.all')}
        </p>
      )}
    </nav>
  );
}

// --------------------------------------------------------------------- reset

const RESET_HERE = 'es-reset-here';

/**
 * The way back to Everdell with the base game from every list: the game and the boxes are set back, the
 * search words, the other filters and the order go, and that choice is what the browser keeps from then
 * on. The button is on the page with every list and never changes its size. While its list is on screen
 * a press does nothing, and the button says so in the two ways a button can without leaving the
 * keyboard's path: `aria-disabled`, and a sentence a screen reader reads after its name. (The `disabled`
 * of a button would take it out of that path, and the focus with it at the press that sets it.)
 */
function Reset({ view }: { view: ViewState }) {
  const { t } = useWords();
  const first = kitGame.sorts[0]!.id;
  const here = isStart(view, boxesOf, first);
  return (
    <div className="es-reset">
      <button
        type="button"
        className="es-reset__button"
        data-reset
        aria-disabled={here ? 'true' : undefined}
        aria-describedby={here ? RESET_HERE : undefined}
        onClick={() => {
          // The search box may hold words the address does not have yet.
          if (isStart(currentView(), boxesOf, first)) return;
          // It clears every filter, as the kit's "Clear all" does, and is counted by that name.
          tell('filter-reset');
          keep(START);
          navigate(listHref({ ...START_VIEW, ...inLanguage() }));
          window.scrollTo(0, 0);
        }}
      >
        {t('es.reset', { game: t(`value.game.${START.game}`), box: START.boxes.map((box) => t(`value.box.${box}`)).join(t('es.list')) })}
      </button>
      <span id={RESET_HERE} hidden>
        {t('es.reset.here')}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------- works with

/** The tokens a player of this game can pick: colours and kinds its texts name, and its linked cards. */
function pickable(chosen: GameId) {
  const used: readonly string[] = WITH_TOKENS.filter((token) => (index.worksWith.get(token)?.[chosen] ?? 0) > 0);
  return {
    colours: used.filter((token) => token.startsWith('colour-')),
    kinds: used.filter((token) => token.startsWith('kind-')),
    // Promo cards are found by their names; as a list of links they would only repeat their originals.
    cards: used.filter((token) => {
      const card = index.byToken.get(token);
      return card !== undefined && card.game === chosen && card.kind !== 'promo';
    }),
  };
}

function WorksWith({ chosen, view }: { chosen: GameId | null; view: ViewState }) {
  const { t, name } = useWords();
  const current = view.chips.with?.[0] ?? '';
  if (!chosen && !current) return null;
  const withToken = (token: string): ViewState => {
    const chips = { ...currentView().chips };
    if (token) chips.with = [token];
    else delete chips.with;
    return { ...currentView(), chips };
  };
  const none: readonly string[] = [];
  const options = chosen ? pickable(chosen) : { colours: none, kinds: none, cards: none };
  // The cards stand by their names. The record has them in the order of the first language's names
  // (transform.ts); in another language they are put in the order of their names there.
  const byName = (tokens: readonly string[]) => {
    if (t.language === kitGame.languages[0]) return tokens;
    const order = new Intl.Collator(t.locale, { sensitivity: 'base', numeric: true });
    return [...tokens].sort((one, other) => order.compare(name(one), name(other)));
  };
  const group = (label: string, tokens: readonly string[]) =>
    tokens.length > 0 ? (
      <optgroup label={label}>
        {tokens.map((token) => (
          <option key={token} value={token}>
            {name(token)}
          </option>
        ))}
      </optgroup>
    ) : null;
  const listed = [...options.colours, ...options.kinds, ...options.cards].includes(current);
  return (
    <div className="es-with" data-with={current}>
      <label>
        <span>{t('es.with.label')}</span>
        <select
          value={current}
          onChange={(event) => {
            // Counted by the filter's name where something is picked, and never by what was picked.
            if (event.target.value !== '') tell('filter-with');
            navigate(listHref(withToken(event.target.value)));
            window.scrollTo(0, 0);
          }}
        >
          <option value="">{t('es.with.none')}</option>
          {current && !listed ? <option value={current}>{name(current)}</option> : null}
          {group(t('es.with.group.colours'), options.colours)}
          {group(t('es.with.group.kinds'), options.kinds)}
          {group(t('es.with.group.cards'), byName(options.cards))}
        </select>
      </label>
      {current ? (
        <p className="es-with__showing" role="status">
          {t(isClassToken(current) ? 'es.with.showing.class' : 'es.with.showing', { name: name(current) })}
          {t('es.gap')}
          <a {...inApp(() => listHref(withToken('')))}>{t('es.with.clear')}</a>
        </p>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------ what is missing

function lacking(id: GameId) {
  const own = perGame(id);
  const count = (field: NonNullable<Card['unknown']>[number]) => own.filter((card) => card.unknown?.includes(field)).length;
  return {
    city: own.filter((card) => card.colour !== undefined).length,
    cost: count('cost'),
    points: count('points'),
    pairing: count('pairing'),
    copies: count('copies'),
    // The entries that do have a number of cards in the deck, and the cards that makes: the note says
    // where the number comes from when it is no line of the entry's own document.
    counted: own.filter((card) => card.copies !== undefined).length,
    cards: own.reduce((sum, card) => sum + (card.copies ?? 0), 0),
    text: count('text'),
  };
}

function Missing({ chosen }: { chosen: GameId | null }) {
  const { t, say } = useWords();
  return (
    <details className="es-missing" data-missing>
      <summary
        onClick={(event) => {
          // A press on the summary of the closed note opens it.
          if (event.currentTarget.parentElement?.hasAttribute('open') === false) tell('missing-opened');
        }}
      >
        <span>{t('es.missing.summary')}</span>
      </summary>
      <div className="es-missing__body">
        {GAMES.filter((id) => !chosen || id === chosen).map((id) => (
          <p key={id} data-missing-game={id}>
            {chosen ? null : <strong>{t('es.labelled', { label: t(`value.game.${id}`) })}</strong>}
            {say(`es.missing.${id}`, lacking(id))}
          </p>
        ))}
        <p>{t('es.missing.other')}</p>
        <p>{t('es.missing.help')}</p>
        <p className="es-missing__data" data-read-on>
          {say('es.missing.data', { entries: entries.all, when: readOn(t) })}
          {t('es.gap')}
          <a data-documents-link {...inApp(documentsHref, () => (tell('credits-documents'), ask(DOCUMENTS_ID)))}>
            {say('es.missing.documents', { count: documents.length })}
          </a>
        </p>
        <p className="es-missing__data" data-drawn>
          {t('es.missing.drawn')}
        </p>
        <p className="es-missing__data" data-frame>
          {t('es.missing.frame')}
          {ART_SHOWN ? `${t('es.gap')}${t('es.missing.art')}` : null}
        </p>
        <p className="es-missing__data" data-from-players>
          {say('es.missing.players', {
            cards: PLAYERS_BOXES.reduce((sum, box) => sum + box.cards, 0),
            mark: t('es.players.mark'),
          })}
        </p>
        <p className="es-missing__data" data-symbols>
          {t('es.missing.symbols')}
        </p>
      </div>
    </details>
  );
}

// ------------------------------------------- a part of the credits page, asked for

/**
 * The heading of a part of the credits page. When the part is what the visitor asked for, the page goes
 * to the heading once, after the credits above it are drawn, and the keyboard goes on from there: the
 * next Tab is the part's first link. `on` says that the address is the credits page's; the step begins
 * when that page does.
 */
function useAsked(id: string, on: boolean) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!on || asked !== id) return undefined;
    const stop = onceInPlace(
      () => title.current,
      (heading) => {
        asked = null;
        heading.scrollIntoView();
        heading.focus({ preventScroll: true });
      },
    );
    return () => {
      if (asked === id) asked = null;
      stop();
    };
  }, [id, on]);
  return title;
}

// --------------------------------------------------- the publisher's documents

/**
 * The part of the credits page that the visitor asked for, if any: by a link of the site that leads to it
 * (the note on what is missing to the list of documents, the mark under an opened card to the players'
 * lists), or by arriving at the address that names it (`…/credits/#documents`). A browser goes to the
 * part an address names by itself when the part is shown as the page arrives; these are shown a moment
 * later, with the kit's credits. A reload, Back and Forward are not such an arrival: the kit puts the
 * page where the visitor left it.
 */
let asked: string | null =
  (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'navigate'
    ? ([DOCUMENTS_ID, PLAYERS_ID].find((id) => location.pathname + location.hash === partHref(id)) ?? null)
    : null;

function ask(id: string): void {
  asked = id;
}

/** The mark of a value that is from players' card lists leads here: a link for CardFace.tsx. */
export const toPlayersLists = () => inApp(playersHref, () => (tell('credits-players'), ask(PLAYERS_ID)));

/**
 * A box as the page names it where it speaks of the values from players' card lists: by its name, and
 * with both numbers of the record where the lists agree on a part of its cards alone. The name alone
 * would say of every card of the box what holds for some.
 */
const playersBox = ({ t, say }: Words, box: PlayersBox): string =>
  box.cards < box.entries ? say('es.players.box.part', { cards: box.cards, entries: box.entries, box: t(`value.box.${box.box}`) }) : t(`value.box.${box.box}`);

/**
 * Calls `then` once the part is shown under the kit's credits and the fonts are in: it is then where it
 * stays. Looks once a frame, for two seconds of frames at the most (a tab that is out of sight has no
 * frames, and goes on looking when it is seen).
 */
function onceInPlace(heading: () => HTMLElement | null, then: (heading: HTMLElement) => void): () => void {
  let frames = 0;
  let gone = false;
  const look = () => {
    if (gone) return;
    const at = heading();
    if (at?.isConnected && at.getClientRects().length > 0 && document.querySelector('[data-credits]')) {
      void document.fonts.ready.then(() =>
        requestAnimationFrame(() => {
          if (!gone && at.isConnected) then(at);
        }),
      );
    } else if (++frames < 120) requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
  return () => {
    gone = true;
  };
}

/**
 * The documents of the publisher that the data repository lists as its sources, on the credits page: one
 * row for each with its title, its address, the day it was downloaded, its size and its SHA-256, as the
 * record has them (`documents` in data/everdell-data.json). Nothing here is typed, and nothing is left
 * out or cut short: a visitor can select a checksum and compare it. The record's other values of a
 * document (the page of the publisher that links it, the number of its pages) come along in the script and
 * are not shown.
 *
 * Not every document of the list gave the entries something. The words over the rows say how many the
 * entries cite and which, counted and named here from the entries, and what the others are: rulebooks,
 * which the data repository used for counts, rules of the game and checks or lists without having used
 * them (its record says which).
 *
 * `on` says that the address is the credits page's. The list is in the page either way; the step that
 * goes to its heading for a visitor who asked begins when the credits page does.
 */
function Documents({ on }: { on: boolean }) {
  const { t, say } = useWords();
  const title = useAsked(DOCUMENTS_ID, on);
  return (
    <section className="es-documents" id={DOCUMENTS_ID} aria-labelledby="es-documents-title" data-documents data-on={on ? '' : undefined}>
      <h3 id="es-documents-title" tabIndex={-1} ref={title}>
        {t('es.documents.title')}
      </h3>
      <p data-documents-stood>{t('es.documents.stood', { when: readOn(t) })}</p>
      <p data-documents-about>{say('es.documents.about', { count: documents.length, cited: cited.length, names: cited.map((doc) => apart(t, doc.title)).join(t('es.list.names')), others: documents.length - cited.length })}</p>
      <ol className="es-documents__list">
        {documents.map((doc) => (
          <li key={doc.id} data-documents-row={doc.id}>
            <strong data-documents-name {...ofRecord(t)}>
              {doc.title}
            </strong>
            <dl>
              <div>
                <dt>{t('es.documents.address')}</dt>
                <dd>
                  <a href={doc.url} rel="noreferrer" data-documents-address {...ofRecord(t)} {...telling('link-document')}>
                    {doc.url}
                  </a>
                </dd>
              </div>
              <div>
                <dt>{t('es.documents.day')}</dt>
                <dd data-documents-day>{fetchedDay(doc.fetched, t)}</dd>
              </div>
              <div>
                <dt>{t('es.documents.size')}</dt>
                <dd data-documents-size>{say('es.documents.bytes', { bytes: doc.bytes })}</dd>
              </div>
              <div>
                <dt>{t('es.documents.sha256')}</dt>
                <dd>
                  <code data-documents-sha256 {...ofRecord(t)}>
                    {doc.sha256}
                  </code>
                </dd>
              </div>
            </dl>
            {/* A document without pages is a web page, and no two downloads of one are the same bytes. */}
            {doc.pages === null ? <p data-documents-webpage>{t('es.documents.webpage')}</p> : null}
          </li>
        ))}
      </ol>
    </section>
  );
}

// ------------------------------------------------- the players' card lists

/**
 * What the credits page says of the values that are from card lists made by players (data/players.json):
 * which values, the rule they are shown by, the four lists by name and licence, and what is shown of
 * each box. The numbers and the names are the record's; nothing here is typed. The mark of such a value
 * under an opened card leads here.
 */
function Players({ on }: { on: boolean }) {
  const said = useWords();
  const { t, say } = said;
  const title = useAsked(PLAYERS_ID, on);
  const boxes = PLAYERS_BOXES.map((box) => playersBox(said, box));
  return (
    <section className="es-documents es-players-lists" id={PLAYERS_ID} aria-labelledby="es-players-title" data-players-lists data-on={on ? '' : undefined}>
      <h3 id="es-players-title" tabIndex={-1} ref={title}>
        {t('es.players.title')}
      </h3>
      <p data-players-about>{t('es.players.about', { boxes: boxes.join(t('es.list')), mark: t('es.players.mark') })}</p>
      <ul className="es-documents__list">
        {PLAYERS_LISTS.map((list) => (
          <li key={list.repository} data-players-list={list.repository}>
            <a href={list.address} rel="noreferrer" {...telling('link-players-list')}>
              <strong {...ofRecord(t)}>{list.repository}</strong>
            </a>
            <p>
              {t(`es.players.what.${list.what}`, { by: apart(t, list.by) })}
              {t('es.gap')}
              <span data-players-licence>{list.licence ? t('es.players.licence', { licence: apart(t, list.licence) }) : t('es.players.licence.none')}</span>
              {list.notFor ? `${t('es.gap')}${t('es.players.notFor', { fields: Object.keys(list.notFor).map((field) => t(`es.players.field.${field}`)).join(t('es.list')) })}` : null}
            </p>
          </li>
        ))}
      </ul>
      <p data-players-taken>{t('es.players.taken')}</p>
      <p>{t('es.players.shown')}</p>
      <ul className="es-players-lists__boxes">
        {PLAYERS_BOXES.map((box) => (
          <li key={box.box} data-players-box={box.box}>
            <strong>{t(`value.box.${box.box}`)}</strong>
            {box.cards < box.entries ? (
              <span data-players-part>
                {t('es.list')}
                {say('es.players.box.of', { cards: box.cards, entries: box.entries })}
              </span>
            ) : null}
            {t('es.labelled', { label: '' })}
            {PLAYERS_FIELDS.filter((field) => box.values[field] !== undefined)
              .map((field) => say('es.players.count', { field: t(`es.players.field.${field}`), count: box.values[field]! }))
              .join(t('es.list'))}
            {t('es.stop')}
            {box.copies ? (
              <span data-players-adds>
                {t('es.gap')}
                {say('es.players.adds', { sum: box.copies.sum, counted: apart(t, box.copies.counted) })}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ------------------------------------------------------------------- about

/** A sentence of the text table with links in the places it names: "from {archive} and {duo}". */
function rich(text: string, parts: Readonly<Record<string, ReactNode>>): ReactNode[] {
  return text.split(/\{(\w+)\}/).map((piece, at) => (at % 2 === 1 ? <span key={at}>{parts[piece] ?? `{${piece}}`}</span> : piece));
}

/** A link to one of the publisher's documents, to a page of it where one is named. */
function Doc({ id, label, page }: { id: string; label: string; page?: number }) {
  const doc = DOCUMENTS[id];
  if (!doc) return <>{label}</>;
  return (
    <a href={page ? `${doc.url}#page=${page}` : doc.url} rel="noreferrer" data-document={id} {...telling('link-rulebook')}>
      {label}
    </a>
  );
}

/**
 * Under the list, on every page: which boxes go together. Whose game it is and the documents the
 * texts come from are in the footer's notice, which the kit also writes into every page at build time.
 */
function About() {
  const { t, say } = useWords();
  return (
    <section className="es-about" aria-label={t('es.about.title')} data-about>
      <p data-combine>
        {rich(t('es.about.combine'), {
          gilded: <Doc id="gilded" label={say('es.ref.gilded', { page: 14 })} page={14} />,
          duo: <Doc id="duo-rules" label={say('es.ref.duo', { page: 16 })} page={16} />,
          emerland: <Doc id="emerland-rules" label={say('es.ref.emerland', { page: 3 })} page={3} />,
        })}
      </p>
    </section>
  );
}

// ------------------------------------------------------------------ the page

function portal(node: ReactNode, host: HTMLElement) {
  return createPortal(node, host);
}

export function Site({ top, about }: { top: HTMLElement; about: HTMLElement }) {
  const { place, list } = useSyncExternalStore(subscribe, getSnapshot);
  const onCards = place.route.name === 'grid' || place.route.name === 'card';
  const chosen = chosenIn(list)?.game ?? null;
  // `data-on` is the site's own word for "this part belongs to the address": the style sheet goes by it
  // only in a browser that cannot ask what the kit has drawn.
  return (
    <>
      {portal(
        <div className="es-top" data-on={onCards ? '' : undefined}>
          <Switch chosen={chosen} />
          <div className="es-tools">
            <Reset view={list} />
            <WorksWith chosen={chosen} view={list} />
            <Missing chosen={chosen} />
          </div>
        </div>,
        top,
      )}
      {portal(
        <>
          <Documents on={place.route.name === 'credits'} />
          <Players on={place.route.name === 'credits'} />
          <About />
        </>,
        about,
      )}
    </>
  );
}
