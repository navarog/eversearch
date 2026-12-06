/**
 * The parts a game builds its card from (see src/game/CardFace.tsx).
 * The card is drawn by the site: no scan of a printed card is needed, and it
 * must look right with no picture at all.
 */
import { useContext, useState, type CSSProperties, type ReactNode } from 'react';
import { CardLinkContext, CardTextsContext, CardTitleIdContext, useKit } from '../app/context.tsx';
import { languageDir } from '../core/language.ts';
import { madeByModel, onGround, type AssetSource } from '../core/sources.ts';
import { iconFile, parseIconText } from '../core/text.ts';

/** What an element that holds one of a card's texts says of it. Nothing at all on a page in the site's first language. */
export interface CardTextAttributes {
  /** The language of the text, where it is not the page's: a text the language shown does not have. */
  lang?: string;
  /** The way the text runs: the card's frame keeps the first language's direction, the text has its own. */
  dir?: 'ltr' | 'rtl';
  /** The field of the card the text is. */
  'data-field'?: string;
  /** The note points at this text. */
  'data-marked'?: '';
}

const NO_ATTRIBUTES: CardTextAttributes = {};

/**
 * For a card face that draws a text of the card in an element of its own: `{...textOf(card.text)}`
 * on that element. The kit's `CardTitle` and `CardText` do it themselves.
 *
 * On a page in another language than the first, a text of the card that the language has runs the
 * way the language is written, and one it does not have is marked as the first language's
 * (`lang`, `dir`): read aloud in the right voice, its full stop at the right end. A text is known
 * by being a text field of the card that is drawn. On a page in the first language nothing is added.
 */
export function useCardText(): (text: unknown) => CardTextAttributes {
  const { game, language, originalOf } = useKit();
  const texts = useContext(CardTextsContext);
  const first = game.languages[0];
  if (!texts || language === first) return () => NO_ATTRIBUTES;
  return (text) => {
    if (typeof text !== 'string' || text === '') return NO_ATTRIBUTES;
    const field = Object.keys(game.fields).find((key) => game.fields[key]!.kind === 'text' && texts.card[key] === text);
    if (field === undefined) return NO_ATTRIBUTES;
    const tint = texts.marked.includes(field) ? ({ 'data-marked': '' } as const) : {};
    return originalOf.get(texts.card.id)?.[field] === text
      ? { lang: first, dir: languageDir(game, first), 'data-field': field, ...tint }
      : { dir: languageDir(game, language), 'data-field': field, ...tint };
  };
}

const AS_WRITTEN: { dir?: 'auto' } = { dir: 'auto' };
const AS_THE_CARD: { dir?: 'auto' } = {};

/**
 * For a line inside a card that is no text of the card: a line of the kit's own (under a picture),
 * a label the card face hands to one of the kit's parts (the type in the band, a trait). They are in
 * the language of the page, and the card keeps the direction of the first language. On a page that
 * runs the other way than the card, such a line runs the way its own first letter is written
 * (`dir="auto"`): its last stop stands at its end. On every other page nothing is added.
 */
function useOwnWay(): { dir?: 'auto' } {
  const { game, t } = useKit();
  return t.dir === languageDir(game, game.languages[0]) ? AS_THE_CARD : AS_WRITTEN;
}

/**
 * One `[token]`, with its text alternative: a picture, a picture drawn in the colour of the text
 * (`ink`), or a word in place of a picture (`word`). An unknown token stays as text.
 */
export function Icon({ token, className }: { token: string; className?: string }) {
  const { game } = useKit();
  const icon = game.icons[token];
  if (!icon) return <span className="kit-icon-missing">[{token}]</span>;
  const own = className ? ` ${className}` : '';
  if (icon.word !== undefined) {
    return (
      <span className={`kit-icon-word${own}`} role="img" aria-label={icon.alt} data-icon={token}>
        {icon.word}
      </span>
    );
  }
  const src = game.site.basePath + iconFile(game.icons, token);
  if (icon.ink) {
    // Only the shape of the file is used: the box is filled with the text's colour and the file cuts it out.
    const file = { '--kit-icon-file': `url("${encodeURI(src)}")` } as CSSProperties;
    return <span className={`kit-icon kit-icon--ink${own}`} role="img" aria-label={icon.alt} data-icon={token} style={file} />;
  }
  return <img className={`kit-icon${own}`} src={src} alt={icon.alt} width={18} height={18} decoding="async" draggable={false} data-icon={token} />;
}

/**
 * Card text with its icons and line breaks. An icon never starts a line on its
 * own: it stays with the word (or number) before it and with the full stop or
 * comma after it. A no-break space is not enough for that, because browsers
 * allow a line break next to a picture, so the three are wrapped together.
 */
export function IconText({ text }: { text: string }) {
  const parts = parseIconText(text);
  const out: ReactNode[] = [];
  let lead = '';
  for (let index = 0; index < parts.length; index++) {
    const part = parts[index]!;
    const next = parts[index + 1];
    if (part.type === 'break') {
      out.push(<br key={index} />);
    } else if (part.type === 'text') {
      let value = part.value;
      const word = next?.type === 'icon' ? /\S+ ?$/.exec(value) : null;
      if (word) {
        lead = word[0].replace(/ $/, '\u00a0');
        value = value.slice(0, word.index);
      }
      if (value) out.push(value);
    } else {
      const tail = next?.type === 'text' ? /^[.,;:!?)]+/.exec(next.value)?.[0] : undefined;
      if (tail && next?.type === 'text') parts[index + 1] = { type: 'text', value: next.value.slice(tail.length) };
      out.push(
        lead || tail ? (
          <span className="kit-nowrap" key={index}>
            {lead}
            <Icon token={part.token} />
            {tail}
          </span>
        ) : (
          <Icon key={index} token={part.token} />
        ),
      );
      lead = '';
    }
  }
  return <>{out}</>;
}

export interface CardFrameProps {
  /** Picks the card's colours: the game's CSS maps `[data-tone='…']` to `--tone`. */
  tone?: string;
  variant: 'grid' | 'full';
  children: ReactNode;
}

export function CardFrame({ tone, variant, children }: CardFrameProps) {
  const { game, t } = useKit();
  // A card is laid out the way the site's first language is written, whatever the page is in: a
  // translation does not mirror a card. Its texts run their own way (`useCardText`).
  const own = languageDir(game, game.languages[0]);
  return (
    <article className={`kit-card kit-card--${variant}`} data-tone={tone} dir={t.dir === own ? undefined : own}>
      {children}
    </article>
  );
}

/** The coloured strip that names the card's type; anything else in it sits on the right. */
export function CardBand({ label, children }: { label: string; children?: ReactNode }) {
  const ownWay = useOwnWay();
  return (
    <div className="kit-card__band">
      <span className="kit-card__type" {...ownWay}>
        {label}
      </span>
      {children}
    </div>
  );
}

/** The card's name. In the grid it is the link that opens the details. */
export function CardTitle({ children }: { children: ReactNode }) {
  const link = useContext(CardLinkContext);
  const id = useContext(CardTitleIdContext);
  const textOf = useCardText();
  return (
    <h2 className="kit-card__title" id={id} {...textOf(children)}>
      {link ? (
        <a href={link.href} onClick={link.onClick}>
          {children}
        </a>
      ) : (
        children
      )}
    </h2>
  );
}

export interface Cost {
  /** Icon token of the resource. */
  readonly icon: string;
  readonly amount: number;
}

/** Amounts with their resource icons: "2 [vapor] 1 [rivet]". */
export function CardCosts({ costs, label }: { costs: readonly Cost[]; label?: string }) {
  if (costs.length === 0) return null;
  return (
    <span className="kit-card__costs" role="group" aria-label={label}>
      {costs.map((cost) => (
        <span className="kit-card__cost" key={cost.icon}>
          {cost.amount}
          <Icon token={cost.icon} />
        </span>
      ))}
    </span>
  );
}

/**
 * Under a picture that the site shows on a ground of its own (its entry names a `ground` in the place
 * of a licence and of a permission): the entry's credit line in the list, and the credit line with
 * the ground after it in the details. Every word is the site's: the kit has none for such a picture,
 * puts none before the line, and says neither that it is open nor that anyone permitted it.
 *
 * Only a site that shows such a file has this in its script (`KIT_GROUND`).
 */
function GroundCaption({ source, variant }: { source: AssetSource; variant: 'grid' | 'full' }) {
  const ownWay = useOwnWay();
  return (
    <figcaption {...ownWay} data-ground={variant}>
      <span data-ground-credit>{source.credit}</span>
      {variant === 'full' ? (
        <>
          {' '}
          <span data-ground-words>{source.ground!.words}</span>
        </>
      ) : null}
    </figcaption>
  );
}

/**
 * The picture slot. The file lives in `public/art/`; its credit line comes
 * from `data/sources.json` and shows under the picture in the details. A
 * picture that stands on a ground has its credit line under it in the list
 * as well, and its ground in the details.
 */
export function CardPicture({ file, variant }: { file: string | undefined; variant: 'grid' | 'full' }) {
  const { game, sources, t } = useKit();
  // A picture that does not load (offline and never seen, or gone) is left
  // out: the card is whole without it, and a broken image is not.
  const [failed, setFailed] = useState<string | null>(null);
  const ownWay = useOwnWay();
  if (!file || failed === file) return null;
  const source = sources.find((entry) => entry.file === `public/art/${file}`);
  return (
    <figure className="kit-card__picture">
      <img
        src={`${game.site.basePath}art/${file}`}
        alt=""
        loading="lazy"
        decoding="async"
        width={320}
        height={180}
        onError={() => setFailed(file)}
      />
      {KIT_GROUND && source && onGround(source) ? (
        <GroundCaption source={source} variant={variant} />
      ) : variant === 'full' && source ? (
        <figcaption {...ownWay}>
          {t('card.picture', { credit: source.credit })}
          {/* A picture that a model made says so where it is shown, and one that is not open does: not only on the credits page. */}
          {madeByModel(source) ? <span data-model> {t('card.picture.model')}</span> : source.permission ? <span data-permission> {t('card.picture.permission')}</span> : null}
        </figcaption>
      ) : null}
    </figure>
  );
}

export function CardText({ text, kind = 'rules' }: { text: string | undefined; kind?: 'rules' | 'flavor' }) {
  const textOf = useCardText();
  if (!text) return null;
  return (
    <p className={`kit-card__text kit-card__text--${kind}`} {...textOf(text)}>
      <IconText text={text} />
    </p>
  );
}

export function CardTraits({ traits, label }: { traits: readonly string[]; label: string }) {
  const ownWay = useOwnWay();
  if (traits.length === 0) return null;
  return (
    <ul className="kit-card__traits" aria-label={label}>
      {traits.map((trait) => (
        <li key={trait} {...ownWay}>
          {trait}
        </li>
      ))}
    </ul>
  );
}

/** A number with an icon in the corner of the card: points, strength and the like. */
export function CardStat({ icon, value, label }: { icon: string; value: number | undefined; label: string }) {
  if (value === undefined) return null;
  return (
    <span className="kit-card__stat" role="group" aria-label={`${label}: ${value}`}>
      <span aria-hidden="true">{value}</span>
      <Icon token={icon} />
    </span>
  );
}

/** The bottom row of a card: traits on the left, a stat on the right. */
export function CardFoot({ children }: { children: ReactNode }) {
  return <div className="kit-card__foot">{children}</div>;
}
