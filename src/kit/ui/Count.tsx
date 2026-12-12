/**
 * What the page says of the count without cookies (`count` in the config), where a count is sent:
 * one line in the footer.
 *
 * Where nothing is counted that way (a local build, a copy under another host name, a page inside
 * a frame) the page says nothing of such a count. A site that names no count address is sent none
 * of this (`KIT_COUNT`).
 */
import { useKit } from '../app/context.tsx';
import { countEvent, countSaid } from '../app/count.ts';

/**
 * What a link that leads away is given in a site that counts: its press is told to the count by
 * a fixed name, and for a sister site by which one of the config's it is. Never the address: the
 * name is looked up in the site's list (`countEvent`), and a link that is not in it tells nothing.
 * It is spread onto the link behind `KIT_COUNT`, so a site without a count has the link as it was.
 */
export const told = (name: string, member?: string) => ({ onClick: () => countEvent(name, member) });

/** The footer's line: what is counted, in one sentence. Nothing where nothing is counted. */
export function CountLine({ className }: { className?: string }) {
  const { game, t } = useKit();
  const said = countSaid(game);
  return said ? (
    <p className={className} data-count-said>
      {t(said)}
    </p>
  ) : null;
}
