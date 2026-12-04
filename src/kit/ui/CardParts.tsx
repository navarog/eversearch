/**
 * The parts a game builds its card from (see src/game/CardFace.tsx).
 * The card is drawn by the site: no scan of a printed card is needed, and it
 * must look right with no picture at all.
 */
import { useContext, useState, type ReactNode } from 'react';
import { CardLinkContext, CardTitleIdContext, useKit } from '../app/context.tsx';
import { iconFile, parseIconText } from '../core/text.ts';

/** One `[token]` as a picture with its text alternative. An unknown token stays as text. */
export function Icon({ token, className }: { token: string; className?: string }) {
  const { game } = useKit();
  const icon = game.icons[token];
  if (!icon) return <span className="kit-icon-missing">[{token}]</span>;
  return (
    <img
      className={className ? `kit-icon ${className}` : 'kit-icon'}
      src={game.site.basePath + iconFile(game.icons, token)}
      alt={icon.alt}
      width={18}
      height={18}
      decoding="async"
      draggable={false}
    />
  );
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
  return (
    <article className={`kit-card kit-card--${variant}`} data-tone={tone}>
      {children}
    </article>
  );
}

/** The coloured strip that names the card's type; anything else in it sits on the right. */
export function CardBand({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div className="kit-card__band">
      <span className="kit-card__type">{label}</span>
      {children}
    </div>
  );
}

/** The card's name. In the grid it is the link that opens the details. */
export function CardTitle({ children }: { children: ReactNode }) {
  const link = useContext(CardLinkContext);
  const id = useContext(CardTitleIdContext);
  return (
    <h2 className="kit-card__title" id={id}>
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
 * The picture slot. The file lives in `public/art/`; its credit line comes
 * from `data/sources.json` and shows under the picture in the details.
 */
export function CardPicture({ file, variant }: { file: string | undefined; variant: 'grid' | 'full' }) {
  const { game, sources, t } = useKit();
  // A picture that does not load (offline and never seen, or gone) is left
  // out: the card is whole without it, and a broken image is not.
  const [failed, setFailed] = useState<string | null>(null);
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
      {variant === 'full' && source ? (
        <figcaption>
          {t('card.picture', { credit: source.credit })}
          {/* A picture that is not open says so where it is shown, not only on the credits page. */}
          {source.permission ? <span data-permission> {t('card.picture.permission')}</span> : null}
        </figcaption>
      ) : null}
    </figure>
  );
}

export function CardText({ text, kind = 'rules' }: { text: string | undefined; kind?: 'rules' | 'flavor' }) {
  if (!text) return null;
  return (
    <p className={`kit-card__text kit-card__text--${kind}`}>
      <IconText text={text} />
    </p>
  );
}

export function CardTraits({ traits, label }: { traits: readonly string[]; label: string }) {
  if (traits.length === 0) return null;
  return (
    <ul className="kit-card__traits" aria-label={label}>
      {traits.map((trait) => (
        <li key={trait}>{trait}</li>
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
