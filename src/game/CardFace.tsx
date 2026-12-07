/**
 * How an entry is drawn, from the kit's card parts. The grid shows the `grid`
 * variant at a fixed height: kind, box, name, the start of the text. The
 * details show `full`: everything the official documents give, the entries it
 * works with as links, what no official list has, and where it comes from.
 *
 * Two kinds of entry are drawn another way (PrintedCard.tsx): the 48 critters and
 * constructions of Everdell's base game in the frame of the printed card, from
 * what is printed on each (data/printed.json), and a forest location as its
 * board, where the list has the room for one and when it is opened (place.ts).
 * Their details stand under the card, on a sheet of their own.
 *
 * Nothing here shows a field the data does not have. A printed field that is
 * missing from the official lists is named as missing there, never guessed; what
 * the frame shows of it is read off the printed card, and the details say so.
 * Beyond the base game such a value is shown where two card lists made by
 * players agree on it (data/players.json), and never without its mark: the
 * words "from players' card lists (two agree)", which under an opened card are
 * the link to what the credits page says of those lists.
 */
import { Fragment, useLayoutEffect, type ReactNode } from 'react';
import type { CardFaceProps } from '../kit/app/context.tsx';
import { useKit } from '../kit/app/context.tsx';
import type { Route } from '../kit/core/url.ts';
import { placeHref } from '../kit/core/url.ts';
import { EMPTY_VIEW, type ViewState } from '../kit/core/view.ts';
import { CardBand, CardFoot, CardFrame, CardText, CardTitle, CardTraits, Icon, IconText, useCardText } from '../kit/ui/CardParts.tsx';
import { PRINTS_COPIES, type Card } from './config.ts';
import { DOCUMENTS } from './generated.ts';
import { entryIndex } from './index.ts';
import { byCount, linkWords, written } from './speak.ts';
import { cardToken } from './relations.ts';
// The parts that stand beside the kit's page start with the first card module, and the first card's
// layout effect places them (mount.ts). The game's other file that the kit loads and that draws
// something is parts.tsx: the parts for the kit's own places, which the kit puts into the page itself.
import { ensurePlaced } from './mount.ts';
import { ForestBoard, PrintedCard } from './PrintedCard.tsx';
import { BOARD_KIND, tallHere } from './place.ts';
import { PLAYERS_FIELDS, playersOf, type PlayersValues } from './players.ts';
import { RESOURCES, printedOf, type Printed } from './printed.ts';
import { toPlayersLists } from './Site.tsx';

/**
 * A text of the card that the site draws in an element of its own: the foil text, the note, a cost,
 * a heading of the publisher's list. On a page in another language than the first it says what it
 * is, as the kit's own parts do for the name and the text (`useCardText`): the text's field, the
 * language it is in and the way it runs, and the tint while the note under the card names it. On a
 * page in the first language it is the text and nothing around it.
 */
function Said({ text, children }: { text: string; children?: ReactNode }) {
  const said = useCardText()(text);
  const shown = children ?? text;
  return plain(said) ? <>{shown}</> : <span {...said}>{shown}</span>;
}
const plain = (said: object) => Object.keys(said).length === 0;

/** The colour family of the card's band: the card colour where it is known, else the kind. */
function toneOf(card: Card): string {
  if (card.colour && card.colour !== 'unknown') return card.colour;
  if (card.kind.endsWith('-event')) return 'event';
  if (card.kind.startsWith('nightweave-')) return 'nightweave';
  return card.kind;
}

/** A card colour as a plain mark of that colour (theme.css gives it the colour): its name stands beside it. */
function Swatch({ colour }: { colour: string }) {
  return <span className="es-swatch" data-colour={colour} aria-hidden="true" />;
}

function Points({ card, label }: { card: Card; label: string }) {
  const { t } = useKit();
  if (card.points === undefined) return null;
  const both = card.pointsUp !== undefined;
  return (
    <span className="kit-card__stat" role="group" aria-label={`${t('es.labelled', { label })}${both ? `${card.points}${t('es.list')}${card.pointsUp}` : card.points}`}>
      <span aria-hidden="true">{both ? `${card.points}${t('es.list.dot')}${card.pointsUp}` : card.points}</span>
      <Icon token="point" />
    </span>
  );
}

/**
 * The mark of a value in a card of the list: an asterisk for the eye, the mark's words for a screen
 * reader. The link that opens the card lies over the whole of it, so the asterisk can lead nowhere and
 * nothing is shown at it under a pointer: a press there opens the card. What it stands for is said
 * where it can be read: in the line under the list (parts.tsx), and under the opened card, whose
 * heading is the asterisk with the mark's words (`FromPlayers`).
 */
function Marked({ words }: { words: string }) {
  const { t } = useKit();
  return (
    <span className="es-marked" data-players-mark>
      <span aria-hidden="true">*</span>
      <span className="kit-visually-hidden">
        {t('es.list')}
        {words}
      </span>
    </span>
  );
}

/**
 * What a link's token is called in the language shown: a card by its name there (the kit's list of
 * cards is in that language), a kind or a colour by the language's text.
 */
function useLinkName(): (token: string) => string {
  const { t, cards } = useKit();
  const index = entryIndex(cards);
  return (token) => linkWords(t, token, index.byToken.get(token)?.name);
}

export function CardFace({ card, variant }: CardFaceProps<Card>) {
  const { t } = useKit();
  const name = useLinkName();
  // The first cards set the site's own parts into the page, before the kit puts the page back (mount.ts).
  useLayoutEffect(ensurePlaced, []);
  // Emerland's list does not tell critters from constructions: the band says what is known.
  const kind = t(card.kind === 'city' ? 'card.kind.city' : `value.kind.${card.kind}`);
  const box = card.game === 'everdell' ? t(`value.box.${card.box}`) : t(`value.game.${card.game}`);
  const colour = card.colour && card.colour !== 'unknown' ? card.colour : undefined;
  const text = card.text ?? (card.promo ? promoText(card, t, name) : card.unknown?.includes('text') ? t('card.unknown.why.text') : undefined);

  // A card of the base deck stands in the printed card's frame, a forest location is its board.
  const printed = printedOf(card.id);
  if (printed) {
    return (
      <PrintedCard card={card} printed={printed} variant={variant}>
        {variant === 'full' ? (
          <div className="es-sheet" data-details>
            <Details card={card} text={text} printed={printed} />
          </div>
        ) : null}
      </PrintedCard>
    );
  }
  // A forest location is its board where the list has the room for one, and when it is opened. In a
  // list that keeps the lower place it is words on a sheet, as the entries around it (place.ts). The
  // kit draws a card of the list again when the list's view changes, so the answer is the list's own.
  if (card.kind === BOARD_KIND && (variant === 'full' || tallHere())) {
    return (
      <ForestBoard card={card} variant={variant}>
        {variant === 'full' ? (
          <div className="es-sheet" data-details>
            <Details card={card} />
          </div>
        ) : null}
      </ForestBoard>
    );
  }

  // What two card lists made by players agree on, for an entry beyond the base game (players.ts).
  const players = playersOf(card.id);
  if (variant === 'grid') {
    const linked = card.with?.length ?? 0;
    return (
      <CardFrame tone={toneOf(card)} variant={variant}>
        <CardBand label={kind}>
          <span className="es-band__box">{box}</span>
        </CardBand>
        <CardTitle>
          <span className="es-name" data-length={card.name.length > 27 ? 'longest' : card.name.length > 22 ? 'long' : undefined}>
            {card.name}
          </span>
        </CardTitle>
        <CardText text={text} />
        <CardFoot>
          {colour ? (
            <span className="es-colour">
              <Swatch colour={colour} />
              {t(`value.colour.${colour}`)}
            </span>
          ) : null}
          {players?.colour ? (
            <span className="es-colour">
              <Swatch colour={players.colour.is} />
              {t(`value.colour.${players.colour.is}`)}
              <Marked words={t('es.players.mark')} />
            </span>
          ) : null}
          {linked > 0 ? <span className="es-linked">{byCount(t, 'card.linked', linked)}</span> : null}
          <Points card={card} label={t('card.points')} />
          {players?.points ? (
            <span className="kit-card__stat" role="group" aria-label={`${t('es.labelled', { label: t('card.points') })}${players.points.is}${t('es.list')}${t('es.players.mark')}`}>
              <span aria-hidden="true">{players.points.is}</span>
              <span className="es-marked" data-players-mark aria-hidden="true">
                *
              </span>
              <Icon token="point" />
            </span>
          ) : null}
        </CardFoot>
      </CardFrame>
    );
  }

  return (
    <CardFrame tone={toneOf(card)} variant={variant}>
      <CardBand label={kind}>
        <span className="es-band__box">{box}</span>
      </CardBand>
      <CardTitle>{card.name}</CardTitle>
      <Details card={card} text={text} />
    </CardFrame>
  );
}

type T = ReturnType<typeof useKit>['t'];

/**
 * The details of an opened entry, under its name: where it is from, its text, what the official
 * documents give of it, what it works with, what no official list has, and its source. An entry whose
 * text stands on its board has none here; an entry drawn from its printed card says where the printed
 * values are from.
 */
function Details({ card, text, printed }: { card: Card; text?: string; printed?: Printed }) {
  const { t } = useKit();
  // The heading of the publisher's list and the other names are texts of the card inside a line of
  // the site's own: on a page in another language each says what it is (`Said` above). In the first
  // language the line is one run of words.
  const textOf = useCardText();
  const group = card.group ? textOf(card.group) : {};
  const aka = card.aka ? textOf(card.aka) : {};
  const from = [t(`value.game.${card.game}`), card.game === 'everdell' ? t(`value.box.${card.box}`) : ''].filter(Boolean);
  return (
    <>
      <p className="es-sub">
        {plain(group) ? (
          [...from, card.group ?? ''].filter(Boolean).join(t('es.list.dot'))
        ) : (
          <>
            {from.join(t('es.list.dot'))}
            {t('es.list.dot')}
            <span {...group}>{card.group}</span>
          </>
        )}
      </p>
      {card.aka ? (
        <p className="es-aka">
          {plain(aka)
            ? t('card.aka', { names: card.aka })
            : t('card.aka')
                .split('{names}')
                .map((words, at) => (
                  <Fragment key={at}>
                    {at > 0 ? <span {...aka}>{card.aka}</span> : null}
                    {words}
                  </Fragment>
                ))}
        </p>
      ) : null}
      <CardText text={text} />
      {card.foil ? (
        <p className="kit-card__text es-foil">
          <strong>{t('es.labelled', { label: t('card.foil') })}</strong>
          <Said text={card.foil}>
            <IconText text={card.foil} />
          </Said>
        </p>
      ) : null}
      <Facts card={card} />
      {card.traits ? (
        <div className="es-traits">
          <CardTraits traits={card.traits.map((trait) => t(`value.traits.${trait}`))} label={t('field.traits')} />
        </div>
      ) : null}
      <FromPlayers card={card} />
      <Links card={card} />
      {card.note ? (
        <p className="es-note">
          <strong>{t('es.labelled', { label: t('card.note') })}</strong>
          <Said text={card.note}>
            <IconText text={card.note} />
          </Said>
        </p>
      ) : null}
      <Unknown card={card} />
      {printed ? (
        <p className="es-unknown" data-printed>
          {t('frame.read', { day: t.date(printed.read) })}
        </p>
      ) : null}
      <Source card={card} />
    </>
  );
}

function promoText(card: Card, t: T, name: (token: string) => string): string {
  if (card.promo === 'version' && card.of) return t('card.promo.version', { name: name(card.of) });
  return t(card.promo === 'art' ? 'card.promo.art' : 'card.promo.own');
}

/**
 * The printed fields the official documents do give. The number of cards in the deck stands on its card
 * only in a document of `PRINTS_COPIES`; for an entry of another document the label says that the number
 * goes by a rulebook's count, because "Source" under it names the entry's own document.
 */
function Facts({ card }: { card: Card }) {
  const { t } = useKit();
  const rows: [string, ReactNode][] = [];
  if (card.colour && card.colour !== 'unknown') {
    rows.push([
      t('card.colour'),
      <span className="es-colour" key="colour">
        <Swatch colour={card.colour} />
        {t(`value.colour.${card.colour}`)}
      </span>,
    ]);
  }
  if (card.points !== undefined) {
    rows.push([
      t('card.points'),
      card.pointsUp !== undefined ? t('card.pointsBoth', { basic: card.points, upgraded: card.pointsUp }) : String(card.points),
    ]);
  }
  if (card.cost) rows.push([t('card.cost'), card.cost === 'nothing' ? t('card.cost.nothing') : <Said key="cost" text={card.cost} />]);
  if (card.copies !== undefined) rows.push([t(PRINTS_COPIES.includes(card.doc) ? 'card.copies' : 'card.copies.counted'), String(card.copies)]);
  if (card.origin) rows.push([t('card.origin'), <Said key="origin" text={card.origin} />]);
  if (card.pair) {
    // The label names the occupied token; no picture stands for it.
    rows.push([t(card.kind === 'construction' ? 'card.pair.construction' : 'card.pair.critter'), <Said key="pair" text={card.pair} />]);
  }
  if (rows.length === 0) return null;
  return (
    <dl className="es-facts">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The printed values of an entry that are from card lists made by players, under what the official
 * documents give of it and apart from that: a list of its own under the mark, which is its heading and the
 * link to what the credits page says of the lists. The asterisk before the words is the one a card of the
 * list has after such a value; a screen reader is told the words alone. Each value is one that two lists
 * agree on and the entry names as left out by the official lists (data/players.json).
 */
function FromPlayers({ card }: { card: Card }) {
  const { t, cards } = useKit();
  const values = playersOf(card.id);
  if (!values) return null;
  const title = `es-players-${cardToken(card.id)}`;
  return (
    <section className="es-players" aria-labelledby={title} data-players>
      <h3 id={title}>
        <a {...toPlayersLists()} data-players-link>
          <span>
            <span aria-hidden="true">* </span>
            {t('es.players.mark')}
          </span>
        </a>
      </h3>
      <dl className="es-facts">
        {PLAYERS_FIELDS.filter((field) => values[field] !== undefined).map((field) => (
          <div key={field} data-players-value={field}>
            <dt>{t(`card.players.${field}`)}</dt>
            <dd>{playersValue(field, values, t, cards)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** One of those values as the page says it: a colour with its mark, a number, a cost in words, a card by its name. */
function playersValue(field: (typeof PLAYERS_FIELDS)[number], values: PlayersValues, t: T, cards: readonly { readonly id: string; readonly name: string }[]): ReactNode {
  if (field === 'colour') {
    return (
      <span className="es-colour">
        <Swatch colour={values.colour!.is} />
        {t(`value.colour.${values.colour!.is}`)}
      </span>
    );
  }
  if (field === 'cost') {
    const cost = values.cost!.is;
    const parts = RESOURCES.filter((resource) => (cost[resource] ?? 0) > 0).map((resource) => byCount(t, `frame.${resource}`, cost[resource]!));
    return parts.length > 0 ? parts.join(t('es.list')) : t('frame.cost.nothing');
  }
  if (field === 'unique') return t(values.unique!.is ? 'card.players.unique.yes' : 'card.players.unique.no');
  if (field === 'base') return cards.find((other) => other.id === values.base!.is)?.name ?? null;
  return String(values[field]!.is);
}

/** A link that stays in the app on a plain click, and is a real address for everything else. */
function useGo() {
  const { store, game } = useKit();
  return (route: Route, view: ViewState, top: boolean) => ({
    href: placeHref(game, route, view),
    onClick(event: React.MouseEvent<HTMLAnchorElement>) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      store.go(route, view);
      if (top) window.scrollTo(0, 0);
    },
  });
}

/** The entries this one works with: one tap to each card, and to the list of all of them. */
function Links({ card }: { card: Card }) {
  const { t, cards, slugOf, store } = useKit();
  const go = useGo();
  const name = useLinkName();
  const index = entryIndex(cards);
  const own = cardToken(card.id);
  const view = store.get().view;
  // A list of its own, in the language of this one where the address carries the language.
  const listOf = (token: string): ViewState => ({ ...EMPTY_VIEW, ...(view.lang === undefined ? {} : { lang: view.lang }), chips: { game: [card.game], with: [token] } });

  const link = (token: string) => {
    const other = index.byToken.get(token);
    // A card opens in place, over the same list; a kind or a colour is a list of its own.
    const target = other
      ? go({ name: 'card', slug: slugOf.get(other.id)! }, view, false)
      : go({ name: 'grid' }, listOf(token), true);
    return (
      <li key={token}>
        <a className="es-link" data-link={token} {...target}>
          {name(token)}
        </a>
      </li>
    );
  };
  const row = (key: string, label: string, tokens: readonly string[]) =>
    tokens.length > 0 ? (
      <div className="es-links__row" data-links={key}>
        <h3>{label}</h3>
        <ul>{tokens.map(link)}</ul>
      </div>
    ) : null;

  const names = card.names ?? [];
  const namedBy = (index.namedBy.get(own) ?? []).map((other) => cardToken(other.id));
  const versions = (index.versions.get(own) ?? []).map((other) => cardToken(other.id));
  const count = index.worksWith.get(own)?.[card.game] ?? 0;
  if (names.length + namedBy.length + versions.length === 0 && !card.of) return null;

  return (
    <section className="es-links" aria-label={t('field.with')}>
      {card.of ? row('of', t('card.of'), [card.of]) : null}
      {row('names', t('card.names'), names)}
      {row('namedBy', t('card.namedBy'), namedBy)}
      {row('versions', t('card.versions'), versions)}
      {count > 1 ? (
        <p className="es-links__all">
          <a data-link-all={own} {...go({ name: 'grid' }, listOf(own), true)}>
            {byCount(t, 'card.all', count, { name: card.name })}
          </a>
        </p>
      ) : null}
    </section>
  );
}

/** The honest gap: what is printed on the card and in no official list. */
function Unknown({ card }: { card: Card }) {
  const { t } = useKit();
  const printed = (card.unknown ?? []).filter((key) => key !== 'text');
  if (printed.length === 0) return null;
  return (
    <p className="es-unknown" data-unknown>
      {t('card.unknown', { fields: printed.map((key) => t(`value.unknown.${key}`)).join(t('es.list')) })}
      {t('es.gap')}
      {t('card.unknown.why.printed')}
    </p>
  );
}

/** Where the entry comes from: the official document and the page of its PDF. */
function Source({ card }: { card: Card }) {
  const { t } = useKit();
  const doc = DOCUMENTS[card.doc];
  if (!doc) return null;
  const title = t(`value.doc.${card.doc}`);
  return (
    <p className="es-source" data-source>
      {t('es.labelled', { label: t('card.source') })}
      <a href={card.page !== undefined ? `${doc.url}#page=${card.page}` : doc.url} rel="noreferrer">
        {card.page !== undefined ? t('card.source.page', written(t, { title, page: card.page })) : title}
      </a>
    </p>
  );
}
