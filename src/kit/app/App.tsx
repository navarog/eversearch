import { useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { AnyCard } from '../core/define.ts';
import { activeFilterCount, clearAll, isEmptyView, prepare, runView, sectionOf, switchSection, type ViewState } from '../core/view.ts';
import { CardDialog } from '../ui/CardDialog.tsx';
import { Empty, Footer, Header, NotFound, ResultsBar, SearchBar } from '../ui/Chrome.tsx';
import { Credits } from '../ui/Credits.tsx';
import { Filters, WIDE } from '../ui/Filters.tsx';
import { FirstVisit } from '../ui/FirstVisit.tsx';
import { Grid } from '../ui/Grid.tsx';
import { Part } from '../ui/Parts.tsx';
import { Sections } from '../ui/Sections.tsx';
import { useKit, type ListPartProps } from './context.tsx';
import { countEvent, countList } from './count.ts';
import { rememberSection } from './store.ts';

export function App() {
  const { game, cards, cardTexts, cardOf, originalOf, slugOf, store, language, t, first, parts } = useKit();
  const place = useSyncExternalStore(store.subscribe, store.get);
  const { route, view } = place;

  // Typing stays smooth on a slow phone: the list may lag a frame behind the box.
  const shownView = useDeferredValue(view);
  const prepared = useMemo(() => prepare(game, cards), [game, cards]);
  const result = useMemo(() => runView(prepared, shownView, language), [prepared, shownView, language]);
  // The list the visitor is in: the whole game, or one section of it with its own count, filters and orders.
  const section = sectionOf(game, view);
  const facts = prepared.sections[section]!;

  // The filters start open where there is room for them.
  const [filtersOpen, setFiltersOpen] = useState(() => matchMedia(WIDE).matches);

  // Where the page stands. Back and Forward return to where the visitor was.
  // Otherwise a new answer starts at its top when the visitor is scrolled
  // into the old one. Closing a card changes nothing. (A link to another
  // page starts that page at its top where the link is followed: ui/Chrome.tsx.)
  const shown = useRef(result.cards);
  useEffect(() => {
    if (shownView !== place.view) return; // the list is still catching up with the address
    // A site whose uses are counted: the list as it stands now, for what a typed search came to
    // and for a list that shows no card. How many cards and whether a search is on, no word of it.
    if (KIT_COUNT && (place.route.name === 'grid' || place.route.name === 'card')) countList(result.cards.length, place.view.q.trim() !== '');
    const before = shown.current;
    shown.current = result.cards;
    if (store.settle() || store.cameBy() === 'history') return;
    if (sameCards(before, result.cards)) return;
    const grid = document.getElementById('cards');
    if (grid && grid.getBoundingClientRect().top < 0) window.scrollTo(0, 0);
  }, [place, result, shownView, store]);

  // The tab shows where you are: in the site's first language, whatever the page is in. The title is
  // what the built page of the same address has.
  const openCard = route.name === 'card' ? cardOf.get(bySlug(slugOf, route.slug) ?? '') : undefined;
  const titled = openCard ? (originalOf.get(openCard.id) ?? openCard).name : undefined;
  useEffect(() => {
    if (titled !== undefined) document.title = `${titled} · ${game.site.name}`;
    else if (route.name === 'credits') document.title = `${first('credits.title')} · ${game.site.name}`;
    else document.title = game.site.name;
  }, [titled, route.name, game, first]);

  const change = (next: ViewState, mode: 'push' | 'typing' = 'push') => {
    if (mode === 'typing') store.type(next);
    else store.go(route.name === 'card' ? route : { name: 'grid' }, next);
  };
  const clear = () => (KIT_COUNT && countEvent('filter-reset'), change(clearAll(view)));
  const onCards = route.name === 'grid' || route.name === 'card';
  // Another section: the same words, and the filters that section has. The choice is the visitor's
  // own, so a game that remembers the section keeps this one.
  const choose = (next: string) => {
    // The choice of sections is counted as a filter is, by its id in the config and the section chosen.
    if (KIT_COUNT) countEvent(`filter-${game.sections!.id}`, next);
    rememberSection(game, next);
    store.go({ name: 'grid' }, switchSection(prepared.sections, view, next));
  };

  // The site's own parts beside the list, each in its place.
  const partProps: ListPartProps = { view, section, cards: result.cards, change };
  const part = (name: 'aboveSearch' | 'aboveList' | 'belowList' | 'empty') => {
    const Own = parts[name];
    return Own ? (
      <Part name={name}>
        <Own {...partProps} />
      </Part>
    ) : null;
  };

  return (
    // Which places the site fills is said here, for the browser tests to look in each of them. A site in
    // more than one language says as well when the cards are in the language shown: its card texts come
    // after the first draw.
    <div
      className="kit-page"
      data-parts={Object.keys(parts).join(' ') || undefined}
      data-card-texts={game.languages.length > 1 && cardTexts ? language : undefined}
    >
      <a className="kit-skip" href="#cards">
        {t('site.skip')}
      </a>
      <Header />
      {onCards && game.sections ? (
        <Sections section={section} counts={result.sections} hrefOf={(next) => switchSection(prepared.sections, view, next)} onChoose={choose} />
      ) : null}
      {onCards ? part('aboveSearch') : null}
      {onCards ? (
        <SearchBar
          query={view.q}
          total={facts.total}
          filtersOpen={filtersOpen}
          filtersOn={activeFilterCount(view, game)}
          onQuery={(q) => store.type({ ...view, q })}
          onToggleFilters={() => (KIT_COUNT && !filtersOpen && countEvent('filters-opened'), setFiltersOpen((open) => !open))}
        />
      ) : null}
      {KIT_MANY ? <FirstVisit /> : null}
      <main className="kit-main">
        {route.name === 'credits' ? <Credits /> : null}
        {route.name === 'notFound' ? <NotFound card={false} /> : null}
        {onCards ? (
          <>
            {route.name === 'card' && !openCard ? <NotFound card /> : null}
            <div hidden={!filtersOpen}>
              <Filters filters={facts.filters} values={facts.values} view={view} counts={result.counts} bounds={facts.bounds} onChange={change} />
            </div>
            <ResultsBar
              count={result.cards.length}
              total={facts.total}
              sorts={facts.sorts}
              view={view}
              canClear={!isEmptyView(view)}
              onClear={clear}
              onSort={(sort) => (KIT_COUNT && countEvent('sort-changed', sort ?? undefined), change({ ...view, sort }))}
            />
            {part('aboveList')}
            {result.cards.length > 0 ? <Grid cards={result.cards} view={view} /> : <Empty onClear={clear}>{part('empty')}</Empty>}
            {part('belowList')}
          </>
        ) : null}
      </main>
      <Footer />
      {openCard ? <CardDialog card={openCard} list={result.cards} view={view} /> : null}
    </div>
  );
}

/** The same cards in the same order: the answer did not change, whatever was asked. */
function sameCards(a: readonly AnyCard[], b: readonly AnyCard[]): boolean {
  return a.length === b.length && a.every((card, index) => card.id === b[index]!.id);
}

function bySlug(slugOf: ReadonlyMap<string, string>, slug: string): string | undefined {
  for (const [id, own] of slugOf) if (own === slug) return id;
  return undefined;
}
