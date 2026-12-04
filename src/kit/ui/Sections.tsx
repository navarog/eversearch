/**
 * The choice of sections: which list the visitor is in. It is no filter. Each section is a place
 * with an address, so each choice is a link; the one the visitor is in is marked as the current
 * one. Beside each name stands the number of cards that section would show for the words in the
 * search box.
 */
import { useKit } from '../app/context.tsx';
import { valueLabel } from '../core/i18n.ts';
import { placeHref } from '../core/url.ts';
import { sectionValues, type ViewState } from '../core/view.ts';

interface SectionsProps {
  /** The section the visitor is in. */
  section: string;
  /** How many cards each section would show. */
  counts: Readonly<Record<string, number>>;
  /** The view a section would show: the same question, put to that section. */
  hrefOf: (section: string) => ViewState;
  onChoose: (section: string) => void;
}

export function Sections({ section, counts, hrefOf, onChoose }: SectionsProps) {
  const { game, t } = useKit();
  const field = game.sections!.field;
  return (
    <nav className="kit-sections" aria-label={t('sections.label')} data-sections>
      <ul>
        {sectionValues(game).map((value) => (
          <li key={value}>
            <a
              className="kit-sections__choice"
              href={placeHref(game, { name: 'grid' }, hrefOf(value))}
              aria-current={value === section ? 'true' : undefined}
              data-section={value}
              onClick={(event) => {
                // Leave "open in a new tab" and the like to the browser.
                if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                if (value !== section) onChoose(value);
              }}
            >
              <span>{valueLabel(t, field, value)}</span>
              <span className="kit-sections__count">{counts[value] ?? 0}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
