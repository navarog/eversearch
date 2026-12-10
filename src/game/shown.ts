/**
 * The two settings for the pictures on the cards: one for the cards' own art, one for the pictures
 * that an AI model made.
 *
 * The switch for the cards' own art.
 *
 * `true`: the site shows, in the frame of each of the 48 critters and constructions of Everdell's base
 * game, the picture of its printed card, and in a construction's round portrait the face of its critter.
 * No licence was given for these pictures: they are shown on the decision of the site's owner, and the
 * publisher can have them removed the same day (README.md, "How to take the cards' art off").
 *
 * `false` takes every such picture off with the next build: no file of public/art/ is in the built site,
 * no page asks for one, each card shows a tinted area with the words of what its picture shows, the
 * notice and the credits say nothing of the art. The build reads the switch from here (build.ts), and
 * the words of the notice follow it (config.ts).
 */
export const ART_SHOWN = true;

/**
 * The setting for the pictures that an AI model made for entries beyond Everdell's base game
 * (data/ai.json; `npm run ai:take` writes them).
 *
 * `true`: an entry whose name has such a picture shows it on its sheet, in a list and opened, with the
 * words that say a model made it.
 *
 * `false` takes them off every entry with the next build: no list and no opened entry shows or asks
 * for one, and every entry beyond the 48 is words on a sheet. It does not take the files out of the
 * built site: the kit ships every file of public/ and lists every entry of data/sources.json on the
 * credits page, so the files stay at their addresses and the credits keep listing them, each as made
 * by a model, and the notice keeps its sentence about them. They leave the site with their list:
 * `npm run ai:take -- --none` (README.md, "How to take the AI-made pictures off").
 *
 * Neither setting touches what the other is for.
 */
export const AI_SHOWN = true;
