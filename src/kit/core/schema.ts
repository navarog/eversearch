/**
 * The JSON Schema of `data/cards.json`, generated from the game's fields.
 * It is committed beside the data so that editors flag mistakes while typing;
 * a test fails when it no longer matches the config.
 */
import type { AnyGame, FieldDef } from './define.ts';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function fieldSchema(def: FieldDef, tokens: readonly string[]): Json {
  switch (def.kind) {
    case 'id':
      return { type: 'string', minLength: 1 };
    case 'text':
      return def.icons
        ? { type: 'string', minLength: 1, description: `May use the icons ${tokens.map((t) => `[${t}]`).join(' ')}` }
        : { type: 'string', minLength: 1 };
    case 'number': {
      const schema: { [key: string]: Json } = { type: 'number' };
      if (def.min !== undefined) schema.minimum = def.min;
      if (def.max !== undefined) schema.maximum = def.max;
      return schema;
    }
    case 'oneOf':
      return { enum: [...def.values] };
    case 'manyOf':
      return { type: 'array', items: { enum: [...def.values] }, uniqueItems: true };
    case 'flag':
      return { const: true, description: 'Leave the field out for "no".' };
    case 'picture':
      return { type: 'string', pattern: '^[A-Za-z0-9._-]+$', description: 'A file in public/art/.' };
  }
}

export function cardsSchema(game: AnyGame): Json {
  const tokens = Object.keys(game.icons);
  const properties: { [key: string]: Json } = {};
  const required: string[] = [];
  for (const [key, def] of Object.entries(game.fields)) {
    properties[key] = fieldSchema(def, tokens);
    if (!('optional' in def && def.optional)) required.push(key);
  }
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: `${game.site.game} cards`,
    type: 'object',
    properties: {
      $schema: { type: 'string' },
      cards: {
        type: 'array',
        items: { type: 'object', properties, required, additionalProperties: false },
      },
    },
    required: ['cards'],
    additionalProperties: false,
  };
}
