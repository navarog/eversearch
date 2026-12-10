/** The parts of the page around the cards: header, search box, results bar, footer. */
import { useKit } from '../app/context.tsx';
import { countEvent, countTyped } from '../app/count.ts';
import { useTheme, type ThemeChoice } from '../app/theme.ts';
import type { SortDef } from '../core/define.ts';
import { placeHref } from '../core/url.ts';
import { EMPTY_VIEW, type ViewState } from '../core/view.ts';
import { CountLine, told } from './Count.tsx';
import { LanguagePicker } from './Languages.tsx';
import { Notice, Part } from './Parts.tsx';

const THEMES: readonly ThemeChoice[] = ['system', 'light', 'dark'];

/** Plain left-clicks stay in the app; anything else is the browser's business. */
export function useInAppLink() {
  const { store, game } = useKit();
  return (route: Parameters<typeof store.go>[0], view: ViewState = EMPTY_VIEW) => ({
    // The address says the language where it has to, as it will when the link is followed here.
    href: placeHref(game, route, store.speak(view)),
    onClick(event: React.MouseEvent<HTMLAnchorElement>) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      // The store notes where the page stood for Back, then the new page starts at its top.
      store.go(route, view);
      window.scrollTo(0, 0);
    },
  });
}

export function Header() {
  const { game, t } = useKit();
  const link = useInAppLink();
  const [theme, setTheme] = useTheme(game.site.themeColor);
  const themes = (
    <div className="kit-theme" role="group" aria-label={t('theme.label')}>
      {THEMES.map((choice) => (
        <button
          key={choice}
          type="button"
          className="kit-theme__choice"
          data-theme-choice={choice}
          aria-pressed={theme === choice}
          onClick={() => (KIT_COUNT && countEvent('theme', choice), setTheme(choice))}
        >
          {t(`theme.${choice}`)}
        </button>
      ))}
    </div>
  );
  return (
    <header className="kit-header">
      <h1 className="kit-header__name">
        <a {...link({ name: 'grid' })}>{game.site.name}</a>
      </h1>
      {/* A site in one language has the theme alone here, as ever. */}
      {game.languages.length > 1 ? (
        <div className="kit-header__tools">
          <LanguagePicker />
          {themes}
        </div>
      ) : (
        themes
      )}
    </header>
  );
}

interface SearchBarProps {
  query: string;
  total: number;
  filtersOpen: boolean;
  filtersOn: number;
  onQuery: (query: string) => void;
  onToggleFilters: () => void;
}

export function SearchBar({ query, total, filtersOpen, filtersOn, onQuery, onToggleFilters }: SearchBarProps) {
  const { t } = useKit();
  return (
    <div className="kit-searchbar" role="search" tabIndex={-1}>
      <div className="kit-search">
        <label className="kit-visually-hidden" htmlFor="kit-search">
          {t('search.label')}
        </label>
        <input
          id="kit-search"
          type="search"
          value={query}
          placeholder={t.plural('search.placeholder', total)}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="search"
          onChange={(event) => (KIT_COUNT && countTyped(event.target.value !== ''), onQuery(event.target.value))}
          onKeyDown={(event) => {
            // On a phone, "search" on the keyboard puts the keyboard away.
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
        />
        {query !== '' ? (
          <button
            type="button"
            className="kit-search__clear"
            aria-label={t('search.clear')}
            onClick={() => {
              if (KIT_COUNT) countEvent('search-cleared');
              onQuery('');
              document.getElementById('kit-search')?.focus();
            }}
          >
            <span aria-hidden="true">✕</span>
          </button>
        ) : null}
      </div>
      <button
        type="button"
        className="kit-button kit-searchbar__filters"
        aria-expanded={filtersOpen}
        aria-controls="kit-filters"
        onClick={onToggleFilters}
      >
        {t('filters.button')}
        {filtersOn > 0 ? (
          <span className="kit-badge" aria-label={t.plural('filters.on', filtersOn)}>
            {filtersOn}
          </span>
        ) : null}
      </button>
    </div>
  );
}

interface ResultsBarProps {
  count: number;
  /** How many cards the list has with nothing asked: the game's, or the section's. */
  total: number;
  /** The sort orders on offer, the default first. */
  sorts: readonly SortDef[];
  view: ViewState;
  canClear: boolean;
  onClear: () => void;
  onSort: (sort: string | null) => void;
}

export function ResultsBar({ count, total, sorts, view, canClear, onClear, onSort }: ResultsBarProps) {
  const { t } = useKit();
  const searching = view.q.trim() !== '';
  const current = view.sort ?? (searching ? '' : sorts[0]!.id);
  return (
    <div className="kit-results">
      <p className="kit-results__count" role="status">
        <strong data-result-count={count}>{t.plural('results.count', count)}</strong>
        {count !== total ? <span> {t('results.of', { total })}</span> : null}
      </p>
      {canClear ? (
        <button type="button" className="kit-button kit-results__clear" onClick={onClear}>
          {t('filters.clear')}
        </button>
      ) : null}
      <label className="kit-results__sort">
        <span>{t('sort.label')}</span>
        <select value={current} onChange={(event) => onSort(event.target.value === '' ? null : event.target.value)}>
          {searching ? <option value="">{t('sort.relevance')}</option> : null}
          {sorts.map((sort) => (
            <option key={sort.id} value={sort.id}>
              {t(`sort.${sort.id}`)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

export function Empty({ onClear, children }: { onClear: () => void; children?: React.ReactNode }) {
  const { t } = useKit();
  return (
    <div className="kit-empty" id="cards" data-empty>
      <h2>{t('empty.title')}</h2>
      <p>{t('empty.hint')}</p>
      <button type="button" className="kit-button kit-button--primary" onClick={onClear}>
        {t('empty.clear')}
      </button>
      {children}
    </div>
  );
}

export function NotFound({ card }: { card: boolean }) {
  const { t } = useKit();
  const link = useInAppLink();
  return (
    <div className="kit-notice" role="alert" data-not-found>
      <h2>{t('notFound.title')}</h2>
      {card ? <p>{t('notFound.card')}</p> : null}
      <p>
        <a {...link({ name: 'grid' })}>{t('notFound.back')}</a>
      </p>
    </div>
  );
}

export function Footer({ onPrivacy }: { onPrivacy: (() => void) | null }) {
  const { game, t, parts } = useKit();
  const { site } = game;
  const link = useInAppLink();
  return (
    <footer className="kit-footer">
      {KIT_COUNT ? (
        <>
          <Notice className="kit-footer__notice" />
          {/* What is counted without cookies, where it is: said to every visitor, asked or not. */}
          <CountLine className="kit-footer__notice" />
        </>
      ) : (
        <Notice className="kit-footer__notice" />
      )}
      {site.otherSites.length > 0 ? (
        <nav aria-label={t('footer.otherSites')}>
          <span>{t('footer.otherSites')}: </span>
          <ul>
            {site.otherSites.map((other) => (
              <li key={other.url}>
                <a href={other.url} {...(KIT_COUNT ? told('link-more-search', other.url) : {})}>
                  {other.name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      {parts.footer ? (
        <Part name="footer">
          <parts.footer />
        </Part>
      ) : null}
      <ul className="kit-footer__links">
        <li>
          <a href={site.sourceUrl} {...(KIT_COUNT ? told('link-out', 'source') : {})}>
            {t('footer.source')}
          </a>
        </li>
        <li>
          <a href={site.licence.url} {...(KIT_COUNT ? told('link-out', 'licence') : {})}>
            {t('footer.licence', { name: site.licence.name })}
          </a>
        </li>
        <li>
          <a {...link({ name: 'credits' })}>{t('footer.credits')}</a>
        </li>
        {(site.links ?? []).map((own) => (
          <li key={own.url} data-site-link>
            <a href={own.url} {...(KIT_COUNT ? told('link-out', 'site') : {})}>
              {own.name}
            </a>
          </li>
        ))}
        {onPrivacy ? (
          <li>
            <button type="button" className="kit-linklike" data-consent-again onClick={onPrivacy}>
              {t('footer.privacy')}
            </button>
          </li>
        ) : null}
      </ul>
    </footer>
  );
}
