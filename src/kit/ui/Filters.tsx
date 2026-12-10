/**
 * The filters a game declares: chips with counts, a number range, a switch.
 * Every change goes to the address bar through the store.
 */
import { useId, useState } from 'react';
import { useKit } from '../app/context.tsx';
import { countEvent } from '../app/count.ts';
import type { AnyFilter, AnyGame, ChipsFilter, FilterGroup, RangeFilter, ToggleFilter } from '../core/define.ts';
import { valueLabel } from '../core/i18n.ts';
import { siteKey } from '../core/storage.ts';
import { chosenCount, filterPanel, groupOpen, setRange, setToggle, toggleChip, type ViewState } from '../core/view.ts';
import { Icon } from './CardParts.tsx';

/** Where there is room for the filters beside the list: they start open there, and so do their groups. */
export const WIDE = '(min-width: 760px)';

/** Which groups the visitor opened or closed, by id; a group that is not in it starts as the config says. */
function keptGroups(game: AnyGame): Record<string, boolean> {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(siteKey(game, 'groups')) ?? '{}');
    if (typeof kept !== 'object' || kept === null || Array.isArray(kept)) return {};
    return Object.fromEntries(Object.entries(kept).filter(([, open]) => typeof open === 'boolean')) as Record<string, boolean>;
  } catch {
    return {}; // no storage, or not ours
  }
}

interface FiltersProps {
  /** The filters of the list the visitor is in: the game's, or the section's. */
  filters: readonly AnyFilter[];
  /** Per chips filter: the values to choose from. */
  values: Readonly<Record<string, readonly string[]>>;
  view: ViewState;
  counts: Readonly<Record<string, Readonly<Record<string, number>>>>;
  bounds: Readonly<Record<string, readonly [number, number]>>;
  /** `typing` is for changes that come in a stream (a dragged thumb): no history entry each. */
  onChange: (view: ViewState, mode?: 'push' | 'typing') => void;
}

export function Filters({ filters, values, view, counts, bounds, onChange }: FiltersProps) {
  const { game, t } = useKit();
  const [wide] = useState(() => matchMedia(WIDE).matches);
  const [kept, setKept] = useState(() => keptGroups(game));
  const isOpen = (group: FilterGroup) => groupOpen(group, kept, wide);
  const toggle = (group: FilterGroup) => {
    if (KIT_COUNT && !isOpen(group)) countEvent('filter-group-opened');
    const next = { ...kept, [group.id]: !isOpen(group) };
    setKept(next);
    try {
      localStorage.setItem(siteKey(game, 'groups'), JSON.stringify(next));
    } catch {
      // No storage: as chosen until the page is left.
    }
  };
  const draw = (filter: AnyFilter) => {
    if (filter.kind === 'chips') {
      return <Chips key={filter.id} filter={filter} values={values[filter.id] ?? []} view={view} counts={counts[filter.id] ?? {}} onChange={onChange} />;
    }
    if (filter.kind === 'range') return <Range key={filter.id} filter={filter} view={view} bounds={bounds[filter.id]!} onChange={onChange} />;
    return <Toggle key={filter.id} filter={filter} view={view} onChange={onChange} />;
  };
  return (
    <section id="kit-filters" className="kit-filters" aria-label={t('filters.region')}>
      {/* A filter the site draws itself has no place in the panel, nor has a range with nothing to narrow. */}
      {filterPanel(game, filters, bounds).map((entry) =>
        'filter' in entry ? (
          draw(entry.filter)
        ) : (
          <Group key={entry.group.id} group={entry.group} open={isOpen(entry.group)} chosen={chosenCount(view, entry.filters)} onToggle={() => toggle(entry.group)}>
            {entry.filters.map(draw)}
          </Group>
        ),
      )}
    </section>
  );
}

/**
 * Filters that fold away together. The button is the group's heading: it says whether the group is
 * open and how many of its values are chosen. A closed group is out of the page for the eye, the
 * keyboard and a screen reader alike.
 */
function Group({
  group,
  open,
  chosen,
  onToggle,
  children,
}: {
  group: FilterGroup;
  open: boolean;
  chosen: number;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const { t } = useKit();
  const id = `kit-group-${group.id}`;
  const name = t(`group.${group.id}`);
  return (
    <div className="kit-group" data-group={group.id}>
      <h2 className="kit-group__head">
        <button type="button" className="kit-group__button" aria-expanded={open} aria-controls={id} onClick={onToggle}>
          <span className="kit-group__mark" aria-hidden="true">
            {open ? '−' : '+'}
          </span>
          <span>{name}</span>
          {chosen > 0 ? (
            <span className="kit-badge" aria-label={t.plural('group.chosen', chosen)}>
              {chosen}
            </span>
          ) : null}
        </button>
      </h2>
      <div id={id} className="kit-group__body" role="group" aria-label={name} hidden={!open}>
        {children}
      </div>
    </div>
  );
}

function Chips({
  filter,
  values,
  view,
  counts,
  onChange,
}: {
  filter: ChipsFilter;
  values: readonly string[];
  view: ViewState;
  counts: Readonly<Record<string, number>>;
  onChange: (view: ViewState) => void;
}) {
  const { game, t } = useKit();
  const chosen = view.chips[filter.id] ?? [];
  const hintKey = `filter.${filter.id}.hint`;
  const hint = t.has(hintKey) ? t(hintKey) : filter.select === 'one' ? t('filters.pickOne') : '';
  return (
    <fieldset className="kit-filter" data-filter={filter.id}>
      <legend>
        {t(`filter.${filter.id}`)}
        {hint ? <span className="kit-filter__hint"> ({hint})</span> : null}
      </legend>
      <div className="kit-chips">
        {values.map((value) => {
          const on = chosen.includes(value);
          const count = counts[value] ?? 0;
          return (
            <button
              key={value}
              type="button"
              className="kit-chip"
              data-value={value}
              aria-pressed={on}
              disabled={!on && count === 0}
              onClick={() => (KIT_COUNT && countEvent(`filter-${filter.id}`, value), onChange(toggleChip(view, filter, value, values)))}
            >
              {filter.icons && game.icons[value] ? <Icon token={value} /> : null}
              <span>{valueLabel(t, filter.field, value)}</span>
              <span className="kit-chip__count">{count}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function Range({
  filter,
  view,
  bounds,
  onChange,
}: {
  filter: RangeFilter;
  view: ViewState;
  bounds: readonly [number, number];
  onChange: (view: ViewState, mode?: 'push' | 'typing') => void;
}) {
  const { t } = useKit();
  const label = t(`filter.${filter.id}`);
  const [min, max] = bounds;
  const [low, high] = view.ranges[filter.id] ?? bounds;
  const span = max - min;
  const narrowed = low > min || high < max;
  // The cards follow the thumb; the address follows when it rests.
  const move = (range: readonly [number, number]) => (KIT_COUNT && countEvent(`filter-${filter.id}`), onChange(setRange(view, filter.id, range, bounds), 'typing'));

  return (
    <fieldset className="kit-filter" data-filter={filter.id}>
      <legend>
        {label}
        <span className="kit-filter__hint" data-range-value={filter.id}>
          {' '}
          ({narrowed ? t('range.span', { low, high }) : t('range.any')})
        </span>
      </legend>
      <div className="kit-range">
        <div className="kit-range__track" aria-hidden="true">
          <div
            className="kit-range__fill"
            // From the side the sliders begin at: a slider runs the way the page is read.
            style={{ insetInlineStart: `${((low - min) / span) * 100}%`, insetInlineEnd: `${((max - high) / span) * 100}%` }}
          />
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={1}
          value={low}
          aria-label={t('range.lowest', { label })}
          data-range={`${filter.id}-low`}
          // When both thumbs sit at the top, the lower one must stay reachable.
          style={{ zIndex: low >= max ? 3 : 1 }}
          onChange={(event) => move([Math.min(Number(event.target.value), high), high])}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={1}
          value={high}
          aria-label={t('range.highest', { label })}
          data-range={`${filter.id}-high`}
          style={{ zIndex: 2 }}
          onChange={(event) => move([low, Math.max(Number(event.target.value), low)])}
        />
      </div>
      <div className="kit-range__ends" aria-hidden="true">
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </fieldset>
  );
}

function Toggle({
  filter,
  view,
  onChange,
}: {
  filter: ToggleFilter;
  view: ViewState;
  onChange: (view: ViewState) => void;
}) {
  const { t } = useKit();
  const id = useId();
  const on = view.toggles[filter.id] === true;
  return (
    <div className="kit-filter kit-filter--toggle" data-filter={filter.id}>
      <input
        id={id}
        type="checkbox"
        role="switch"
        aria-checked={on}
        className="kit-switch"
        data-toggle={filter.id}
        checked={on}
        onChange={(event) => (KIT_COUNT && countEvent(`filter-${filter.id}`), onChange(setToggle(view, filter.id, event.target.checked)))}
      />
      <label htmlFor={id}>{t(`filter.${filter.id}`)}</label>
    </div>
  );
}
