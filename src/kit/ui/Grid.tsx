/**
 * The card grid. Only the rows near the screen are in the page: a list of
 * 1,500 cards costs the same to draw and to scroll as a list of 30.
 *
 * Cards have a fixed height (the game sets it), so the place of every row is
 * known without measuring. The page itself scrolls, not a box inside it, so
 * the phone's address bar hides as usual.
 */
import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CardLinkContext, CardTextsContext, useKit, type CardLink, type CardTexts } from '../app/context.tsx';
import { countEvent } from '../app/count.ts';
import { GRID_GAP as GAP, gridCardHeight, gridColumns, type AnyCard } from '../core/define.ts';
import { placeHref } from '../core/url.ts';
import type { ViewState } from '../core/view.ts';

/** Rows kept ready above and below the screen. */
const SPARE_ROWS = 2;

interface Layout {
  columns: number;
  cardWidth: number;
  first: number;
  last: number;
}

function sameLayout(a: Layout, b: Layout): boolean {
  return a.columns === b.columns && a.cardWidth === b.cardWidth && a.first === b.first && a.last === b.last;
}

export function Grid({ cards, view }: { cards: readonly AnyCard[]; view: ViewState }) {
  const { game, t, language } = useKit();
  const { minCardWidth } = game.grid;
  const list = useRef<HTMLUListElement>(null);
  const [layout, setLayout] = useState<Layout>({ columns: 1, cardWidth: minCardWidth, first: 0, last: 3 });

  const measure = useCallback(() => {
    const element = list.current;
    if (!element) return;
    const box = element.getBoundingClientRect();
    const { columns, cardWidth } = gridColumns(game.grid, box.width);
    const rowHeight = gridCardHeight(game.grid, cardWidth, language) + GAP;
    // box.top is where the list starts, measured from the top of the screen.
    const first = Math.max(0, Math.floor(-box.top / rowHeight) - SPARE_ROWS);
    const last = Math.ceil((window.innerHeight - box.top) / rowHeight) + SPARE_ROWS;
    const next = { columns, cardWidth, first, last };
    setLayout((before) => (sameLayout(before, next) ? before : next));
  }, [game, language]);

  // After every render: the filters above may have changed height.
  useLayoutEffect(measure);

  useLayoutEffect(() => {
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        measure();
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    const observer = new ResizeObserver(onScroll);
    if (list.current) observer.observe(list.current);
    // The list also moves when something above it changes its height (a part of the site that opens or
    // closes, a block the site put there): no scroll, no resize, and the list is as large as it was. The
    // page is not, so it says when to look again.
    observer.observe(document.body);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      observer.disconnect();
    };
  }, [measure]);

  const { columns, cardWidth } = layout;
  const cardHeight = gridCardHeight(game.grid, cardWidth, language);
  const rowHeight = cardHeight + GAP;
  const rows = Math.ceil(cards.length / columns);
  const from = Math.min(layout.first, Math.max(0, rows - 1)) * columns;
  const to = Math.min(cards.length, (layout.last + 1) * columns);

  const items = [];
  for (let index = from; index < to; index++) {
    const card = cards[index]!;
    const row = Math.floor(index / columns);
    const column = index % columns;
    items.push(
      <GridItem
        key={card.id}
        card={card}
        view={view}
        position={index + 1}
        total={cards.length}
        // The first card of a row stands where reading begins: at the right in a language written from right to left.
        x={Math.round(column * (cardWidth + GAP)) * (t.dir === 'rtl' ? -1 : 1)}
        y={row * rowHeight}
        width={cardWidth}
        height={cardHeight}
      />,
    );
  }

  return (
    <ul
      ref={list}
      id="cards"
      className="kit-grid"
      aria-label={t('results.list')}
      style={{ height: Math.max(0, rows * rowHeight - GAP) }}
    >
      {items}
    </ul>
  );
}

interface GridItemProps {
  card: AnyCard;
  view: ViewState;
  position: number;
  total: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

const GridItem = memo(function GridItem({ card, view, position, total, x, y, width, height }: GridItemProps) {
  const { game, slugOf, store, CardFace } = useKit();
  const slug = slugOf.get(card.id)!;
  const texts = useMemo<CardTexts>(() => ({ card, marked: [] }), [card]);
  const link = useMemo<CardLink>(
    () => ({
      href: placeHref(game, { name: 'card', slug }, view),
      onClick(event) {
        // Leave "open in a new tab" and the like to the browser.
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
          return;
        }
        event.preventDefault();
        if (KIT_COUNT) countEvent('card-opened');
        store.openCard(slug);
      },
    }),
    [game, slug, view, store],
  );
  return (
    <li
      className="kit-grid__item"
      data-card-id={card.id}
      aria-posinset={position}
      aria-setsize={total}
      style={{ transform: `translate(${x}px, ${y}px)`, width, height }}
    >
      <CardLinkContext.Provider value={link}>
        <CardTextsContext.Provider value={texts}>
          <CardFace card={card} variant="grid" />
        </CardTextsContext.Provider>
      </CardLinkContext.Provider>
    </li>
  );
});
