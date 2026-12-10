/**
 * A critter or a construction of Everdell's base game drawn in the frame of the printed card, and a
 * forest location drawn as its board. The style sheet (frame.css) is written from measured numbers by
 * `npm run frame:make`; this file sets the parts into the page and hands each card's own numbers on
 * (the size and the middle of its name, its copy marks) as custom properties.
 *
 * The frame and the signs are drawings written as code by an AI model after the look of the game's own
 * (the record and the page say so: CLAUDE.md, "What may be shown"). The picture behind the frame is the
 * card's own art, a file of public/art/ with its entry in data/sources.json: it is there while the one
 * switch for the art is on (shown.ts). With the switch off the build takes the picture's name out of
 * every card, and the card shows a tinted area with the words of what its picture shows.
 *
 * Nothing here is an inline drawing: every sign is a file of public/icons/, every shape a rule of the
 * style sheet.
 */
import { Fragment, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useKit } from '../kit/app/context.tsx';
import { iconFile } from '../kit/core/text.ts';
import { CardFrame, CardTitle, IconText, useCardText } from '../kit/ui/CardParts.tsx';
import type { Card } from './config.ts';
import { BANNER_EDGED } from './frame/edge.ts';
import { LOBE_CENTRE, TYPE, bannerSize, crossBar, kindSize, marksOf, nameFit, postSize } from './frame/fit.ts';
import { givesOf, type Item } from './frame/forest.ts';
import { RESOURCES, SHORT_FOR, pictureWords, pieces, splitPrinted, type Printed } from './printed.ts';
import { byCount, ofPage, ofRecord } from './speak.ts';
import { telling } from './tell.ts';
import './frame.css';

/** The widths a card's picture is kept in, and the picture's own size. */
const WIDTHS = [280, 400, 733] as const;
const PICTURE = { width: 733, height: 1024 };
/** How wide the picture is drawn: in the list the browser reads it off the page, where it can; an opened card is 524 px, or the window less its edges. */
const SIZES = {
  grid: 'auto, (max-width: 575px) calc(100vw - 24px), 300px',
  full: '(max-width: 555px) calc(100vw - 32px), 524px',
};

const vars = (values: Readonly<Record<string, string | number | undefined>>): CSSProperties => values as CSSProperties;
const round = (value: number): number => Number(value.toFixed(2));

/** A sign: a file of public/icons/. With no words of its own it is for the eye, and what it stands in says what it is. */
function Sign({ id, words = '' }: { id: string; words?: string }) {
  const { game } = useKit();
  return <img className={`ec-sign ec-sign--${id}`} src={`${game.site.basePath}${iconFile(game.icons, id)}`} alt={words} decoding="async" draggable={false} />;
}

/** The name with the first letter of each word marked: the print sets it larger than the rest. */
function Name({ name }: { name: string }) {
  return name.split(/(\s+|-)/).map((word, at) =>
    word === '' || /^(\s+|-)$/.test(word) ? (
      word
    ) : (
      <Fragment key={at}>
        <span className="ec-cap">{word[0]}</span>
        {word.slice(1)}
      </Fragment>
    ),
  );
}

/** The copy marks: every stroke a point in a row (its step from the stroke before) with the stroke on it. */
function Marks({ copies }: { copies: number }) {
  const { strokes, cross } = marksOf(copies);
  const afterFive = (at: number) => (cross.some((one) => one.over[1] === at - 1) ? { '--g': 1 } : {});
  const point = (at: number, first: boolean) => {
    const stroke = strokes[at]!;
    const step = at === 0 || first ? 0 : round(stroke.x - strokes[at - 1]!.x);
    return (
      <i className="ec-at" key={at} style={vars({ '--p': step, '--y': round(stroke.y - LOBE_CENTRE.y), '--a': stroke.lean, '--l': round(stroke.length), '--w': round(stroke.width), ...afterFive(at) })}>
        <span className="ec-stroke" />
      </i>
    );
  };
  const row: ReactNode[] = [];
  for (let at = 0; at < strokes.length; at += 1) {
    const across = cross.find((one) => one.over[0] === at);
    if (!across) {
      row.push(point(at, false));
      continue;
    }
    const last = across.over[1];
    const bar = crossBar(across, strokes[last]!.x - strokes[at]!.x);
    const points: ReactNode[] = [];
    for (let inside = at; inside <= last; inside += 1) points.push(point(inside, inside === at));
    row.push(
      <span className="ec-five" key={`five-${at}`} style={vars({ '--p': at === 0 ? 0 : round(strokes[at]!.x - strokes[at - 1]!.x), ...afterFive(at) })}>
        {points}
        <span className="ec-cross" style={vars({ '--cl': round(across.left), '--ct': round(across.top - LOBE_CENTRE.y), '--ch': round(across.height), '--clen': round(bar.length), '--cturn': round(bar.turn) })} />
      </span>,
    );
    at = last;
  }
  const middle = (strokes[0]!.x + strokes.at(-1)!.x) / 2;
  return (
    <span className="ec-marks" aria-hidden="true" style={vars({ '--cx': round(middle - LOBE_CENTRE.x) })}>
      {row}
    </span>
  );
}

type T = ReturnType<typeof useKit>['t'];

/** Whether the site has a drawing for a symbol of a printed text. */
const drawn = (name: string) => (RESOURCES as readonly string[]).includes(name) || name === 'any resource' || name === 'card' || /^point token(?: \d+)?$/.test(name) || name.startsWith('worker space');

/** A symbol of a printed text: its drawing, or its words in a small box where the site has no drawing for it. */
function Token({ name, t }: { name: string; t: T }) {
  if ((RESOURCES as readonly string[]).includes(name)) return <Sign id={name} words={name} />;
  if (name === 'any resource') return <Sign id="any" words={name} />;
  if (name === 'card') return <Sign id="card" words={name} />;
  const points = /^point token(?: (\d+))?$/.exec(name);
  if (points) {
    const label = points[1] ? byCount(t, 'frame.points', Number(points[1])) : t('frame.token');
    return (
      <span className="ec-token" role="img" aria-label={label} title={label} {...ofPage(t)}>
        <Sign id="point" />
        {/* A token without a number keeps a letter's place, so that it stands on the line as one with a number does. */}
        <b>{points[1] ?? '\u200b'}</b>
      </span>
    );
  }
  if (name.startsWith('worker space')) {
    // A space the print marks (a padlock and the name of the card that opens it) says so in the record's words.
    const own = !name.startsWith('worker space, ');
    const label = own ? t('frame.worker') : name;
    return (
      <span className="ec-workersign ec-workersign--inline" role="img" aria-label={label} title={label} {...(own ? ofPage(t) : {})}>
        <Sign id="worker" />
      </span>
    );
  }
  // The record's words, or the few words the site has for a symbol that the record describes in a sentence.
  const short = SHORT_FOR[name];
  return (
    <span className="ec-any" role="img" aria-label={name} title={short ? name : undefined}>
      {short ? t(short) : name}
    </span>
  );
}

/** A printed text with its signs; the words Critter and Construction are bold, as on the card. */
function Words({ text, t }: { text: string; t: T }) {
  const bold = (words: string) => words.split(/\b((?:Critters?|Constructions?)(?:'s|’s)?)(?![\w])/).map((part, at) => (at % 2 === 1 ? <b key={at}>{part}</b> : part));
  return pieces(text).map((piece, at) => {
    if ('words' in piece) return <Fragment key={at}>{bold(piece.words)}</Fragment>;
    const inner = (
      <>
        {piece.before ? `${piece.before} ` : null}
        <Token name={piece.token} t={t} />
        {piece.after}
      </>
    );
    // A sign stays on the line of the number before it. Words in a box break where they must.
    return (piece.before || piece.after) && drawn(piece.token) ? (
      <span className="ec-nb" key={at}>
        {inner}
      </span>
    ) : (
      <Fragment key={at}>{inner}</Fragment>
    );
  });
}

/**
 * In the list a card has the height of its place, and a text that needs more room than its sheet has
 * there is cut at a whole line (the style sheet puts the ellipsis). This counts the lines that fit: the
 * room is the text's part of the sheet, which the style sheet sizes. It is counted again when that part
 * changes its size, and when what stands in it does: the words (a font that comes late wraps them into
 * other lines) and what stands above them (a sign, a token). Without the second a text counted for one
 * height and drawn at another is cut through the middle of a line, with no ellipsis. What stands in the
 * part is counted again in the next frame: the count changes the words' own height, and a watcher that
 * changed what it watches while it is told of a change would be told again in the same frame.
 * The opened card needs none of it: it grows with its text. The kit's list keeps a card's component
 * for that card alone (its key is the card's id), so the text never changes under it.
 */
function useLinesThatFit(on: boolean) {
  const main = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = main.current;
    const words = box?.querySelector<HTMLElement>('.ec-words');
    if (!on || !box || !words || typeof ResizeObserver === 'undefined') return undefined;
    const over = () => box.scrollHeight - box.clientHeight;
    const fit = () => {
      words.style.removeProperty('-webkit-line-clamp');
      if (over() <= 0) return;
      const line = parseFloat(getComputedStyle(words).lineHeight);
      if (!(line > 0)) return;
      // A line with a sign in it can be higher than a line of words: begin with the lines of words that would fit, and take one off while the text still runs over.
      let lines = Math.max(1, Math.floor((words.getBoundingClientRect().height - over()) / line + 0.02));
      words.style.setProperty('-webkit-line-clamp', String(lines));
      while (lines > 1 && over() > 0) {
        lines -= 1;
        words.style.setProperty('-webkit-line-clamp', String(lines));
      }
    };
    // The heights of what stands in the part, as the last count left them: a change of one of them that
    // is not the count's own asks for another count.
    const heights = () => Array.from(box.children, (part) => (part as HTMLElement).offsetHeight).join(' ');
    let counted = '';
    const count = () => {
      fit();
      counted = heights();
    };
    count();
    const observer = new ResizeObserver(count);
    observer.observe(box);
    let frame = 0;
    const inside = new ResizeObserver(() => {
      if (heights() === counted) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(count);
    });
    for (const part of box.children) inside.observe(part);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      inside.disconnect();
    };
  }, [on]);
  return main;
}

/** The file of a card's picture at another width, and of its round portrait: named after the picture's own file. */
const fileAt = (picture: string, width: number): string => picture.replace(/-\d+\.webp$/, `-${width}.webp`);
const faceOf = (picture: string): string => picture.replace(/-\d+\.webp$/, '-face.webp');

export interface PrintedCardProps {
  card: Card;
  printed: Printed;
  variant: 'grid' | 'full';
  /** What stands under the card in its details. */
  children?: ReactNode;
}

export function PrintedCard({ card, printed, variant, children }: PrintedCardProps) {
  const { game, sources, t } = useKit();
  const art = `${game.site.basePath}art/`;
  // The card's picture, while the art is shown: the build takes the field out of every card otherwise.
  const picture = card.picture;
  const source = picture ? sources.find((entry) => entry.file === `public/art/${picture}`) : undefined;
  // A picture that does not load is left out, never shown broken: without a network a browser has the
  // pictures it has shown before and no other. The card then stands as it does with the art off, its
  // tint with the words of what the picture shows; a face that does not load leaves the plain disc.
  // What was lost is kept with the card it was lost on: an opened card's component goes on to the next card.
  const [lostOn, setLost] = useState<{ id: string; picture?: boolean; face?: boolean }>({ id: card.id });
  const lost = lostOn.id === card.id ? lostOn : { id: card.id };
  const lose = (what: 'picture' | 'face') => setLost((was) => ({ ...(was.id === card.id ? was : { id: card.id }), [what]: true }));
  const shown = picture !== undefined && source !== undefined && !lost.picture;
  const face = shown && !lost.face && printed.type === 'construction' && sources.some((entry) => entry.file === `public/art/${faceOf(picture)}`) ? faceOf(picture) : undefined;

  // The frame shows the words of the printed card, which the record has in the first language: on a
  // page in another language each of them says so (`lang`, `dir`), and a sign inside them whose words
  // are the table's names the language of the page again. In the first language nothing is said.
  const record = ofRecord(t);
  const inFirst = Object.keys(record).length === 0;

  const main = useLinesThatFit(variant === 'grid');
  const fit = nameFit(card.name, printed.type);
  const text = splitPrinted(printed.text);
  const cost = RESOURCES.filter((resource) => (printed.cost[resource] ?? 0) > 0).map((resource) => ({ resource, count: printed.cost[resource]! }));
  const costWords = cost.length > 0 ? cost.map(({ resource, count }) => byCount(t, `frame.${resource}`, count)).join(t('es.list')) : t('frame.cost.nothing');
  const pointsWords = byCount(t, 'frame.points', printed.points);
  const copiesWords = byCount(t, 'frame.copies', printed.copies);
  const gemWords = t(`frame.gem.${printed.colour}`);
  // The printed name is shown beside the site's where the two differ in more than spacing and capitals.
  const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const aka = plain(card.name) !== plain(printed.name) ? printed.name : undefined;
  const short = pictureWords(card.id) ?? printed.shows;
  const long = [
    printed.shows,
    printed.animal ? t('frame.animal', { animal: printed.animal }) : undefined,
    printed.type === 'construction' ? t('frame.portrait.is', { words: printed.portrait ?? t('frame.portrait.copy', { name: printed.pairing }) }) : undefined,
  ].filter((line): line is string => line !== undefined);
  const files = shown
    ? {
        src: `${art}${picture}`,
        srcSet: WIDTHS.map((width) => `${art}${fileAt(picture, width)} ${width}w`).join(', '),
        sizes: SIZES[variant],
        width: PICTURE.width,
        height: PICTURE.height,
        decoding: 'async' as const,
        loading: variant === 'grid' ? ('lazy' as const) : undefined,
      }
    : undefined;

  return (
    <CardFrame tone="frame" variant={variant}>
      <figure
        className="ec"
        data-card={card.id}
        data-art={shown ? 'shown' : 'off'}
        data-colour={printed.colour}
        data-type={printed.type}
        data-copies={printed.copies}
        data-aka={aka ? '' : undefined}
        data-open={printed.open ? '' : undefined}
        data-edge={shown && BANNER_EDGED.includes(card.id) ? '' : undefined}
        style={vars({ '--ec-name-middle': fit.middle, ...(fit.size < TYPE.name ? { '--ec-name-size': round(fit.size) } : {}) })}
      >
        <div className="ec-face">
          <div className="ec-band" />
          <CardTitle>
            <span className="ec-name">
              <Name name={card.name} />
            </span>
          </CardTitle>
          {aka ? (
            <p className="ec-aka">
              <span className="ec-sr">{t('frame.printed.as')} </span>
              <span aria-hidden="true">{t('frame.printed.short')} </span>
              {inFirst ? aka : <span {...record}>{aka}</span>}
            </p>
          ) : null}
          <div className="ec-box">
            <span className="ec-roll" aria-hidden="true" />
            <p className="ec-kind" {...record} style={vars({ '--ec-kind-size': round(kindSize(printed.line)) })}>
              {printed.line}
            </p>
            <div className="ec-text">
              {text.small ? (
                <p className="ec-small" {...record}>
                  <Words text={text.small} t={t} />
                </p>
              ) : null}
              <div className="ec-main" ref={main}>
                {text.lead === null ? null : 'worker' in text.lead ? (
                  <span className="ec-spaces">
                    <span className="ec-lead ec-workersign" role="img" aria-label={t('frame.worker')} title={t('frame.worker')}>
                      <Sign id="worker" />
                    </span>
                    {text.lead.second ? (
                      <span className="ec-lead ec-workersign" role="img" aria-label={text.lead.second} title={text.lead.second}>
                        <Sign id="worker" />
                      </span>
                    ) : null}
                  </span>
                ) : (
                  <span className="ec-lead ec-token" role="img" aria-label={byCount(t, 'frame.points', text.lead.points)} title={byCount(t, 'frame.points', text.lead.points)}>
                    <Sign id="point" />
                    <b>{text.lead.points}</b>
                  </span>
                )}
                <p className="ec-words" {...record}>
                  <Words text={text.main} t={t} />
                </p>
              </div>
              {printed.flavour ? (
                <p className="ec-flavour" {...record}>
                  {printed.flavour}
                </p>
              ) : null}
            </div>
          </div>
          <p className="ec-cost">
            <span className="ec-sr">{t('frame.cost', { cost: costWords })}</span>
            <span className="ec-planks" aria-hidden="true">
              {cost.map(({ resource, count }) => (
                <span className={`ec-plank ec-plank--${printed.type === 'critter' ? 'critter' : resource}`} data-resource={resource} key={resource}>
                  <b>{count}</b>
                  <Sign id={resource} />
                </span>
              ))}
            </span>
          </p>
          <p className="ec-coin" title={pointsWords}>
            <span className="ec-coin__digit" aria-hidden="true">
              {printed.points}
            </span>
            <span className="ec-sr">{pointsWords}</span>
          </p>
          <span className="ec-gem" role="img" aria-label={gemWords} title={gemWords}>
            <Sign id={`symbol-${printed.colour}`} />
          </span>
          <span className="ec-lobe" role="img" aria-label={copiesWords} title={copiesWords}>
            <Marks copies={printed.copies} />
          </span>
          {printed.type === 'critter' ? (
            <p className="ec-post" data-part="pairing" style={vars({ '--ec-post-size': round(postSize(printed.pairing)) })}>
              <span className="ec-sr">{t('card.pair.critter')} </span>
              {printed.pairing}
            </p>
          ) : (
            <>
              <p className="ec-banner" data-part="pairing" style={vars({ '--ec-banner-size': round(bannerSize(printed.pairing)) })}>
                <span className="ec-sr">{t('es.labelled', { label: t('card.pair.construction') })}</span>
                {printed.pairing}
              </p>
              {face ? (
                <span className="ec-portrait ec-portrait--face" role="img" aria-label={t('frame.portrait', { name: printed.pairing })} title={t('frame.portrait', { name: printed.pairing })}>
                  <img src={`${art}${face}`} alt="" decoding="async" loading={variant === 'grid' ? 'lazy' : undefined} draggable={false} onError={() => lose('face')} />
                </span>
              ) : (
                <span className="ec-portrait" role="img" aria-label={t('frame.portrait.none', { name: printed.pairing })} title={t('frame.portrait.none', { name: printed.pairing })} />
              )}
            </>
          )}
          {files ? (
            <>
              <img className="ec-art" data-part="art" {...files} alt={variant === 'grid' ? short : long.join(t('es.gap'))} draggable={false} onError={() => lose('picture')} />
              {/* The second copy names its files by their widths alone: the card has one picture that names the file itself. */}
              <img className="ec-more" data-part="art-more" {...files} src={undefined} alt="" aria-hidden="true" draggable={false} />
            </>
          ) : (
            <div className="ec-pic" data-part="words">
              <span className="ec-pic__label">{t('frame.picture.off')}</span>
              {long.map((line) => (
                <p className="ec-pic__long" key={line}>
                  {line}
                </p>
              ))}
              <p className="ec-pic__short">{short}</p>
            </div>
          )}
          <span className="ec-stem" aria-hidden="true" />
          {printed.open ? (
            <>
              <span className="ec-open-rim" aria-hidden="true">
                <Sign id="open-rim" />
              </span>
              <span className="ec-open" data-part="open" role="img" aria-label={t('frame.open', { sentence: printed.open })} title={t('frame.open', { sentence: printed.open })}>
                <Sign id="open-board" />
              </span>
            </>
          ) : null}
          <span className="ec-roots" aria-hidden="true" />
        </div>
        {shown ? (
          <figcaption data-ground={variant}>
            <span data-art-credit>{source.credit}</span>
            {variant === 'full' && source.ground ? (
              <>
                {t('es.gap')}
                <span data-art-words>{source.ground.words}</span>
              </>
            ) : null}
          </figcaption>
        ) : null}
      </figure>
      {variant === 'full' ? (
        <p className="ec-under">
          <a className="ec-original" href={printed.page} rel="noreferrer" {...telling('link-card-page')}>
            {t('frame.original')}
            <span className="ec-sr">{t('frame.original.where', { name: printed.name })}</span>
          </a>
        </p>
      ) : null}
      {children}
    </CardFrame>
  );
}

/** What a board gives, as signs: up to four of a thing are drawn one by one, as the printed tile draws them; more as a number and one sign. */
function Gives({ item }: { item: Item }) {
  if (item.n > 4) {
    return (
      <>
        <b className="ft-n">{item.n}</b>
        <Sign id={item.what} />
      </>
    );
  }
  return Array.from({ length: item.n }, (_, at) => <Sign id={item.what} key={at} />);
}

/** A forest location: the board with what it gives, the two worker spaces, and the entry's words on the frame's sheet. */
export function ForestBoard({ card, variant, children }: { card: Card; variant: 'grid' | 'full'; children?: ReactNode }) {
  const { t, first } = useKit();
  const textOf = useCardText();
  const { signs, label } = givesOf(card.text ?? '');
  // The entry's name is the kind's words and what the location gives: the board shows the second, the
  // heading the first. The name is in the language of the page where that language has the entry and
  // in the first language where it has not, and the heading has the kind's words in the name's language.
  const kind = [t('frame.forest'), first('frame.forest')].find((words) => card.name.startsWith(words)) ?? t('frame.forest');
  const rest = card.name.startsWith(kind) ? card.name.slice(kind.length) : `${t('es.labelled', { label: '' })}${card.name}`;
  return (
    <CardFrame tone="frame" variant={variant}>
      <figure className="ec ft" data-colour="green" data-forest={card.id} data-gives={signs ? 'signs' : 'words'}>
        <div className="ft-face">
          <div className="ft-scene">
            <p className="ft-board" role="img" aria-label={label}>
              {signs ? (
                signs.map((way, at) => (
                  <Fragment key={at}>
                    {at > 0 ? <span className="ft-or">{t('frame.or')}</span> : null}
                    <span className="ft-way">
                      {way.map((item) => (
                        <Gives item={item} key={item.what} />
                      ))}
                    </span>
                  </Fragment>
                ))
              ) : (
                <span className="ft-words">{label}</span>
              )}
            </p>
            <span className="ft-post" aria-hidden="true" />
            <span className="ft-space ft-space--1" role="img" aria-label={t('frame.worker')}>
              <Sign id="worker" />
            </span>
            <span className="ft-space ft-space--2" role="img" aria-label={t('frame.worker.second')}>
              <Sign id="worker" />
            </span>
            <span className="ft-four" aria-hidden="true">
              <Sign id="4p" />
            </span>
          </div>
          <div className="ft-box">
            <CardTitle>
              <span className="ft-kind">
                {kind}
                <span className="ec-sr">{rest}</span>
              </span>
            </CardTitle>
            <p className="ft-text" {...(card.text ? textOf(card.text) : {})}>
              <IconText text={card.text ?? ''} />
            </p>
          </div>
        </div>
      </figure>
      {children}
    </CardFrame>
  );
}
