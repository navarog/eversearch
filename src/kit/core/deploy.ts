/**
 * Whether a run of the workflow publishes the site. The workflow in
 * `.github/workflows/` is the site's own file; what it asks here is the one
 * thing the settings decide: `deploy` in `src/game/build.ts` (or, as before
 * that file was, in `src/game/config.ts`).
 */
import type { AnyGame, DeployConfig } from './define.ts';

/** What holds when the config says nothing: from `main`, and only when the owner runs the workflow by hand. */
export const DEFAULT_DEPLOY: DeployConfig = { branch: 'main', onPush: false };

export function deployOf(game: Pick<AnyGame, 'deploy'>): DeployConfig {
  return game.deploy ?? DEFAULT_DEPLOY;
}

/**
 * The answer for one run, with the reason in plain words. `event` and `ref`
 * are what GitHub gives a run as `GITHUB_EVENT_NAME` and `GITHUB_REF`; `file`
 * is where the site keeps the setting, for the reason to name.
 */
export function publishes(deploy: DeployConfig, event: string, ref: string, file = 'src/game/config.ts'): { publish: boolean; why: string } {
  const branch = `refs/heads/${deploy.branch}`;
  const where = ref.replace(/^refs\/heads\//, '');
  if (event === 'pull_request') return { publish: false, why: 'a pull request is built and tested, never published' };
  if (event !== 'push' && event !== 'workflow_dispatch') {
    return { publish: false, why: `a run started by "${event}" is built and tested, never published` };
  }
  if (ref !== branch) {
    return { publish: false, why: `this is ${where}; the site is published from ${deploy.branch} (deploy.branch in ${file})` };
  }
  if (event === 'workflow_dispatch') return { publish: true, why: `run by hand on ${deploy.branch}` };
  if (deploy.onPush) return { publish: true, why: `a push to ${deploy.branch}, and deploy.onPush is true` };
  return {
    publish: false,
    why:
      `a push to ${deploy.branch} is built and tested, and published only when deploy.onPush in ${file} is true. ` +
      'To publish this once, run the workflow by hand on that branch',
  };
}
