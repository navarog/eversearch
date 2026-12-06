/**
 * How wide each capital, digit and sign of the frame's two fonts is, in thousandths of the font size
 * (weight 700), read from the font files of public/fonts. The frame sets a name, a pairing and the
 * Unique/Common line in capitals and fits each into its part of the card: fit.ts works out the size from
 * these widths, so the page need not measure a text before it draws it.
 */
export const ADVANCES: Readonly<Record<'fraunces700' | 'atkinson700', Readonly<Record<string, number>>>> = {
  fraunces700: { "0": 702, "1": 489, "2": 642, "3": 591, "4": 663, "5": 610, "6": 646, "7": 550, "8": 654, "9": 647, "A": 761, "B": 741, "C": 713, "D": 817, "E": 676, "F": 632, "G": 775, "H": 876, "I": 434, "J": 555, "K": 828, "L": 648, "M": 955, "N": 772, "O": 800, "P": 732, "Q": 801, "R": 791, "S": 628, "T": 721, "U": 758, "V": 738, "W": 1089, "X": 742, "Y": 700, "Z": 652, " ": 211, "-": 404, "'": 199, "/": 502, "&": 783, ".": 298, ",": 310 },
  atkinson700: { "0": 659, "1": 440, "2": 579, "3": 600, "4": 624, "5": 608, "6": 626, "7": 537, "8": 624, "9": 571, "A": 678, "B": 643, "C": 658, "D": 689, "E": 597, "F": 566, "G": 718, "H": 701, "I": 425, "J": 561, "K": 664, "L": 552, "M": 858, "N": 717, "O": 747, "P": 629, "Q": 757, "R": 650, "S": 610, "T": 607, "U": 686, "V": 644, "W": 886, "X": 685, "Y": 650, "Z": 618, " ": 313, "-": 373, "'": 210, "/": 440, "&": 725, ".": 272, ",": 271 },
};
