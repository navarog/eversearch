import type { AnyCard } from './define.ts';
import { slugify } from './text.ts';

/**
 * The address part of every card, by id. A name gives its slug; cards that
 * share a name get their id appended, so every address stays unique.
 */
export function cardSlugs(cards: readonly AnyCard[]): Map<string, string> {
  const uses = new Map<string, number>();
  for (const card of cards) {
    const slug = slugify(card.name);
    uses.set(slug, (uses.get(slug) ?? 0) + 1);
  }
  const slugs = new Map<string, string>();
  for (const card of cards) {
    const slug = slugify(card.name);
    const id = slugify(card.id);
    if (slug === '') slugs.set(card.id, id);
    else slugs.set(card.id, uses.get(slug) === 1 ? slug : `${slug}-${id}`);
  }
  return slugs;
}
