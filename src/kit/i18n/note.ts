/**
 * The note under a card whose texts are not all the printed edition's (ui/Note.tsx), in English.
 * A site in more than one language gets these texts with the kit's others (`en.ts`) and may word
 * each anew in `texts`; a site in one language is not sent them.
 *
 * `{language}` is the name of the site's first language, `{label}` the label of a text of the card
 * (`field.<field>` of the site's texts). What a row says of a source of the site's own is the
 * site's text `note.from.<word>`; `note.from` stands where the site's file says nothing of a text.
 */
export const note = {
  'note.label': 'About this translation',
  'note.row': '{label}: {from}',
  'note.from': 'not from the printed edition',
  'note.sentence': 'The texts named here are not from the printed edition. They may be wrong. When in doubt, the {language} text counts.',
  'note.printed': 'The other texts on this card are from the printed edition.',
  'note.original.show': 'Show the {language} text',
  'note.original.hide': 'Hide the {language} text',
  'note.correct': 'Suggest a better translation',
  'note.correct.for': 'Suggest a better translation: {label}',
} as const;

export type NoteTextKey = keyof typeof note;
