/**
 * The site's parts that stand in the kit's places for a site's own (docs/KIT.md, "put parts of the
 * site's own into the page"):
 *
 *   footer   the site's lines in the footer of every page, between the row of the other card
 *            searches and the row of links: the line for the publisher
 *
 * The kit draws such a part in its own tree, with the page it belongs to, and hands it its texts
 * (`useKit`). So nothing here places a part, shows or hides one by the address or listens for the
 * address, as the parts beside the kit's page have to (Site.tsx, mount.ts, bridge.ts).
 */
import { useKit, type Parts } from '../kit/app/context.tsx';
import { noticeParagraphs } from '../kit/core/text.ts';

/**
 * A line of the footer: a text of the table as one paragraph, in the footer's own type. Words in
 * square brackets with an address behind them are a link, as in the notice, and a plain one as the
 * kit's own are: what the page it leads to is told is the kit's to say (docs/KIT.md, "know what a
 * link tells the next page").
 */
function FootLine({ name, text }: { name: string; text: string }) {
  return (
    <p className="es-foot" data-foot={name}>
      {noticeParagraphs(text)
        .flat()
        .map((piece, at) =>
          piece.href ? (
            // The pieces of one text, in its order: nothing to tell them apart by but their place.
            // oxlint-disable-next-line react/no-array-index-key
            <a key={at} href={piece.href}>
              {piece.text}
            </a>
          ) : (
            piece.text
          ),
        )}
    </p>
  );
}

/** The site's lines in the footer, in their order. Another line is another `FootLine` here. */
function Foot() {
  const { t } = useKit();
  return <FootLine name="take-down" text={t('es.foot.takedown')} />;
}

export const parts: Parts = { footer: Foot };
