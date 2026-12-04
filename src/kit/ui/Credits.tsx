/**
 * The credits page, generated from `data/sources.json`: every asset with author, credit line and source,
 * and with its licence, or with who allowed the site to show it when it is not open.
 */
import { useKit, type AssetSource } from '../app/context.tsx';
import { withPermission } from '../core/sources.ts';
import { useInAppLink } from './Chrome.tsx';

const ORDER: readonly AssetSource['kind'][] = ['art', 'icon', 'site', 'font', 'sound', 'software'];

export function Credits() {
  const { game, sources, t } = useKit();
  const link = useInAppLink();
  const base = game.site.basePath;
  const open = sources.filter((entry) => !withPermission(entry));
  const permitted = sources.filter(withPermission);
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
  const from = (entry: AssetSource) => (entry.source === 'original' ? t('credits.original') : <a href={entry.source}>{t('credits.source')}</a>);
  return (
    <div className="kit-credits" data-credits>
      <p>
        <a {...link({ name: 'grid' })}>← {t('credits.back')}</a>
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
              const { by, record, terms } = entry.permission!;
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
                    {terms ? <>. {terms}</> : null}
                    <br />
                    {record.startsWith('https://') ? (
                      <a href={record} data-permission-record>
                        {t('credits.permission.record')}
                      </a>
                    ) : (
                      // A file of the repository is not served with the site: say where it is, and how to get there.
                      <span data-permission-record>
                        {t('credits.permission.record')}: {t('credits.permission.file', { file: record })} (<a href={game.site.sourceUrl}>{t('footer.source')}</a>)
                      </span>
                    )}
                    {' · '}
                    {from(entry)}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {ORDER.map((kind) => {
        const entries = open.filter((entry) => entry.kind === kind);
        if (entries.length === 0) return null;
        return (
          <section key={kind} data-open={kind}>
            <h3>{t(`credits.kind.${kind}`)}</h3>
            <ul className="kit-credits__list">
              {entries.map((entry) => (
                <li key={entry.file ?? entry.title} data-credit={entry.file ?? entry.title}>
                  {picture(entry)}
                  <div>
                    <strong>{entry.title}</strong> {t('credits.by', { author: entry.author })}
                    <br />
                    <span className="kit-credits__line" data-credit-line>
                      {entry.credit}
                    </span>
                    <br />
                    <a href={entry.licenceUrl}>{entry.licence}</a>
                    {entry.licenceFile ? (
                      <>
                        {' '}
                        (<a href={base + entry.licenceFile.replace(/^public\//, '')}>{t('credits.licenceText')}</a>)
                      </>
                    ) : null}
                    {' · '}
                    {from(entry)}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
