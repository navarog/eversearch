/**
 * What the kit draws around a site's own: the place a part stands in, and the site's notice.
 *
 * The notice is the text `footer.notice`, as paragraphs with their links. The footer shows it, and
 * so does the end of every page written at build time. A site that wants it on the first screen
 * as well puts `<Notice />` into a part of its own (`src/game/parts.tsx`). When the site shows files
 * with permission that are not open, the notice says so wherever it stands; and when it shows
 * pictures that a model made, it says that, in a sentence of its own.
 */
import { useKit } from '../app/context.tsx';
import { noticeCounts } from '../core/sources.ts';
import { noticeParagraphs } from '../core/text.ts';
import { told } from './Count.tsx';

export function Notice({ className }: { className?: string }) {
  const { game, sources, t } = useKit();
  const paragraphs = noticeParagraphs(t('footer.notice', { publisher: game.site.publisher, game: game.site.game }));
  const { permitted, model } = noticeCounts(sources);
  return (
    <>
      {paragraphs.map((pieces, index) => (
        // The paragraphs of one text, in its order: nothing to tell them apart by but their place.
        // oxlint-disable-next-line react/no-array-index-key
        <p key={index} className={className}>
          {pieces.map((piece, at) =>
            piece.href ? (
              // oxlint-disable-next-line react/no-array-index-key
              <a key={at} href={piece.href} {...(KIT_COUNT ? told('link-out', 'notice') : {})}>
                {piece.text}
              </a>
            ) : (
              piece.text
            ),
          )}
        </p>
      ))}
      {permitted > 0 ? (
        <p className={className} data-permission-notice>
          {t('footer.permission')}
        </p>
      ) : null}
      {model > 0 ? (
        <p className={className} data-model-notice>
          {t('footer.model')}
        </p>
      ) : null}
    </>
  );
}

/** A place for a part of the site's own: the kit puts the part in, once, and keeps it there. */
export function Part({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="kit-part" data-part={name}>
      {children}
    </div>
  );
}
