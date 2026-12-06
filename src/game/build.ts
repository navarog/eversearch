/**
 * What only the build and the workflow read (docs/KIT.md, "keep a setting out of what visitors are
 * sent"). One setting stands here: the switch for the pictures that are shown without a licence, the
 * cards' own art. The kit asks for it in this file; its value is the site's one switch for the art
 * (shown.ts), so that the notice, which the page words itself, cannot say another thing than the
 * build does. Whether a push publishes stands in config.ts.
 */
import { defineBuild } from '../kit/core/define.ts';
import { ART_SHOWN } from './shown.ts';

export const build = defineBuild({
  ground: { show: ART_SHOWN },
});
