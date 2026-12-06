/**
 * The one switch for the cards' own art.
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
