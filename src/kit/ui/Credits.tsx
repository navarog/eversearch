/**
 * The credits page, generated from `data/sources.json`: every asset with author, credit line and source,
 * and with its licence, or with who allowed the site to show it when it is not open. The pictures a
 * model made stand apart from both, under their own heading: the model in the place of an author, and
 * the owner's ruling they are shown on. So do the files a site shows on a ground of its own, which
 * have neither a licence nor a permission: under a heading the site words, each with its ground.
 */
import type { ReactNode } from 'react';
import { useKit, type AssetSource } from '../app/context.tsx';
import { GROUND_TEXTS, creditGroups, groundGroups, madeByModel, onGround, withPermission, type Permission } from '../core/sources.ts';
import { useInAppLink } from './Chrome.tsx';
import { told } from './Count.tsx';

const ORDER: readonly AssetSource['kind'][] = ['art', 'icon', 'site', 'font', 'sound', 'software'];
/** The lists of a site that shows files on a ground: theirs, before every list that names a licence. */
const GROUND_FIRST: readonly (AssetSource['kind'] | 'ground')[] = ['ground', 'art', 'icon', 'site', 'font', 'sound', 'software'];

/**
 * The files the site shows on a ground of its own: nobody licensed them and nobody permitted the
 * site to show them. They stand under a heading of their own, never under the one of the files shown
 * with permission and in no list that names a licence. Every word here is the site's: the heading
 * and the sentence under it (two texts the site gives), the credit line and the ground of each entry.
 * The kit adds its "by" before the author and a sign before whose the file is. Files that share
 * author, owner, line and ground stand together, and what they share is said once.
 *
 * Only a site that shows such a file has this in its script (`KIT_GROUND`).
 */
function OnGround({ entries, picture, from }: { entries: readonly AssetSource[]; picture: (entry: AssetSource) => ReactNode; from: (entry: AssetSource) => ReactNode }) {
  const { t } = useKit();
  if (entries.length === 0) return null;
  return (
    <section className="kit-credits__ground" data-ground>
      <h3>{t(GROUND_TEXTS.title)}</h3>
      <p>{t(GROUND_TEXTS.intro)}</p>
      <ul className="kit-credits__list">
        {groundGroups(entries).map((group) => {
          const [entry] = group as [AssetSource, ...AssetSource[]];
          const { owner, words } = entry.ground!;
          const shared = (
            <>
              {t('credits.by', { author: entry.author })}
              {owner ? (
                <>
                  {' · '}
                  <span className="kit-credits__owner" data-ground-owner>
                    © {owner}
                  </span>
                </>
              ) : null}
              <br />
              <span className="kit-credits__line" data-credit-line>
                {entry.credit}
              </span>
              <br />
              <span className="kit-credits__line" data-ground-words>
                {words}
              </span>
            </>
          );
          if (group.length === 1) {
            return (
              <li key={entry.file ?? entry.title} data-credit={entry.file ?? entry.title}>
                {picture(entry)}
                <div>
                  <strong>{entry.title}</strong>
                  {' · '}
                  {from(entry)}
                  <br />
                  {shared}
                </div>
              </li>
            );
          }
          return (
            <li key={entry.file ?? entry.title} className="kit-credits__group" data-credit-group>
              <ul className="kit-credits__members">
                {group.map((member) => (
                  <li key={member.file ?? member.title} data-credit={member.file ?? member.title}>
                    {picture(member)}
                    <span>
                      <strong>{member.title}</strong>
                      {' · '}
                      {from(member)}
                    </span>
                  </li>
                ))}
              </ul>
              <div>{shared}</div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Credits() {
  const { game, sources, t } = useKit();
  const link = useInAppLink();
  const base = game.site.basePath;
  const made = sources.filter(madeByModel);
  // A file on a ground names no licence either, and is in none of the lists that name one.
  const open = KIT_GROUND
    ? sources.filter((entry) => !withPermission(entry) && !madeByModel(entry) && !onGround(entry))
    : sources.filter((entry) => !withPermission(entry) && !madeByModel(entry));
  const permitted = sources.filter((entry) => withPermission(entry) && !madeByModel(entry));
  const picture = (entry: AssetSource) => {
    const shown = entry.file && /\.(svg|png|jpe?g|webp|avif)$/.test(entry.file) ? entry.file : null;
    return shown ? (
      <img
        className={`kit-credits__thumb kit-credits__thumb--${entry.kind}`}
        src={base + shown.replace(/^public\//, '')}
        alt=""
        loading="lazy"
        // Offline, or with the file gone: an empty place, not a broken picture.
        onError={(event) => {
          event.currentTarget.style.visibility = 'hidden';
        }}
      />
    ) : null;
  };
  const from = (entry: AssetSource) => (entry.source === 'original' ? t('credits.original') : <a href={entry.source} {...(KIT_COUNT ? told('link-out', 'credit') : {})}>{t('credits.source')}</a>);
  /** Where a permission, or the ruling a model's picture is shown on, is written down. */
  const recorded = ({ record }: Permission, words: string) =>
    record.startsWith('https://') ? (
      <a href={record} data-permission-record {...(KIT_COUNT ? told('link-out', 'record') : {})}>
        {words}
      </a>
    ) : (
      // A file of the repository is not served with the site: say where it is, and how to get there.
      <span data-permission-record>
        {words}: {t('credits.permission.file', { file: record })} (<a href={game.site.sourceUrl} {...(KIT_COUNT ? told('link-out', 'source') : {})}>{t('footer.source')}</a>)
      </span>
    );
  return (
    <div className="kit-credits" data-credits>
      <p>
        {/* The arrow points back the way the page is read: it is no mirrored character, so the browser leaves it as it is typed.
            The arrow and its space are one piece of text, as they were before the arrow could turn: drawn as two, the arrow's edge is a pixel off. */}
        <a {...link({ name: 'grid' })}>
          {t.dir === 'rtl' ? '→ ' : '← '}
          {t('credits.back')}
        </a>
      </p>
      <h2>{t('credits.title')}</h2>
      <p>{t('credits.intro')}</p>
      {/* What is not open stands first and apart: no list below, each of which names a licence, holds it. */}
      {permitted.length > 0 ? (
        <section className="kit-credits__permission" data-permission>
          <h3>{t('credits.permission.title')}</h3>
          <p>{t('credits.permission.intro')}</p>
          <ul className="kit-credits__list">
            {permitted.map((entry) => {
              const { by, terms } = entry.permission!;
              return (
                <li key={entry.file ?? entry.title} data-credit={entry.file ?? entry.title}>
                  {picture(entry)}
                  <div>
                    <strong>{entry.title}</strong> {t('credits.by', { author: entry.author })}
                    <br />
                    <span className="kit-credits__line" data-credit-line>
                      {entry.credit}
                    </span>
                    <br />
                    <span data-permission-by>{t('credits.permission.by', { by })}</span>
                    {terms ? (
                      <>
                        . <span className="kit-credits__terms">{terms}</span>
                      </>
                    ) : null}
                    <br />
                    {recorded(entry.permission!, t('credits.permission.record'))}
                    {' · '}
                    {from(entry)}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {/* What a model made stands apart as well: it has no author and no licence, and the site says what it is. */}
      {made.length > 0 ? (
        <section className="kit-credits__permission" data-model>
          <h3>{t('credits.model.title')}</h3>
          <p>{t('credits.model.intro')}</p>
          <ul className="kit-credits__list">
            {creditGroups(made).map((group) => {
              const [entry] = group as [AssetSource, ...AssetSource[]];
              const model = entry.madeByModel!;
              // What the pictures of a group share: the model in an author's place, the line, the ruling.
              const shared = (
                <>
                  <span data-model-by>{t(model.code ? 'credits.model.written' : 'credits.model.generated', { model: model.model })}</span>
                  <br />
                  <span className="kit-credits__line" data-credit-line>
                    {entry.credit}
                  </span>
                  {entry.permission ? (
                    <>
                      <br />
                      <span data-permission-by>{t('credits.model.ruling', { by: entry.permission.by })}</span>
                      {entry.permission.terms ? (
                        <>
                          . <span className="kit-credits__terms">{entry.permission.terms}</span>
                        </>
                      ) : null}
                      <br />
                      {recorded(entry.permission, t('credits.model.record'))}
                    </>
                  ) : null}
                </>
              );
              if (group.length === 1) {
                return (
                  <li key={entry.file ?? entry.title} data-credit={entry.file ?? entry.title}>
                    {picture(entry)}
                    <div>
                      <strong>{entry.title}</strong>
                      <br />
                      {shared}
                    </div>
                  </li>
                );
              }
              return (
                <li key={entry.file ?? entry.title} className="kit-credits__group" data-credit-group>
                  <ul className="kit-credits__members">
                    {group.map((member) => (
                      <li key={member.file ?? member.title} data-credit={member.file ?? member.title}>
                        {picture(member)}
                        <strong>{member.title}</strong>
                      </li>
                    ))}
                  </ul>
                  <div>{shared}</div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {(KIT_GROUND ? GROUND_FIRST : ORDER).map((kind) => {
        if (KIT_GROUND && kind === 'ground') return <OnGround key={kind} entries={sources.filter(onGround)} picture={picture} from={from} />;
        const entries = open.filter((entry) => entry.kind === kind);
        if (entries.length === 0) return null;
        return (
          <section key={kind} data-open={kind}>
            <h3>{t(`credits.kind.${kind}`)}</h3>
            <ul className="kit-credits__list">
              {creditGroups(entries).map((group) => {
                const [entry] = group as [AssetSource, ...AssetSource[]];
                const shared = (
                  <>
                    <span className="kit-credits__line" data-credit-line>
                      {entry.credit}
                    </span>
                    <br />
                    <a href={entry.licenceUrl} {...(KIT_COUNT ? told('link-out', 'credit-licence') : {})}>{entry.licence}</a>
                    {entry.licenceFile ? (
                      <>
                        {' '}
                        (<a href={base + entry.licenceFile.replace(/^public\//, '')} {...(KIT_COUNT ? told('link-out', 'credit-licence') : {})}>{t('credits.licenceText')}</a>)
                      </>
                    ) : null}
                  </>
                );
                if (group.length === 1) {
                  return (
                    <li key={entry.file ?? entry.title} data-credit={entry.file ?? entry.title}>
                      {picture(entry)}
                      <div>
                        <strong>{entry.title}</strong> {t('credits.by', { author: entry.author })}
                        <br />
                        {shared}
                        {' · '}
                        {from(entry)}
                      </div>
                    </li>
                  );
                }
                // Files with the same author, licence and credit line: each with its picture, its title and
                // where it came from, then what they share, once.
                return (
                  <li key={entry.file ?? entry.title} className="kit-credits__group" data-credit-group>
                    <ul className="kit-credits__members">
                      {group.map((member) => (
                        <li key={member.file ?? member.title} data-credit={member.file ?? member.title}>
                          {picture(member)}
                          <span>
                            <strong>{member.title}</strong>
                            {' · '}
                            {from(member)}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div>
                      {t('credits.by', { author: entry.author })}
                      <br />
                      {shared}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
