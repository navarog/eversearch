import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_DEPLOY, deployOf, publishes } from './deploy.ts';

const main = 'refs/heads/main';

test('a push publishes nothing until the owner switches it on', () => {
  assert.deepEqual(deployOf({}), { branch: 'main', onPush: false }, 'a config that says nothing');
  const off = publishes(DEFAULT_DEPLOY, 'push', main);
  assert.equal(off.publish, false);
  assert.match(off.why, /deploy\.onPush in src\/game\/config\.ts is true/, 'the reason names the setting, and the file when nothing says where it is');
  assert.match(publishes(DEFAULT_DEPLOY, 'push', main, 'src/game/build.ts').why, /deploy\.onPush in src\/game\/build\.ts is true/, 'and the file the site keeps it in');
  assert.match(publishes(DEFAULT_DEPLOY, 'push', 'refs/heads/other', 'src/game/build.ts').why, /\(deploy\.branch in src\/game\/build\.ts\)/);
  assert.equal(publishes({ branch: 'main', onPush: true }, 'push', main).publish, true);
});

test('the owner can always publish by hand, from the branch of the config and no other', () => {
  assert.equal(publishes(DEFAULT_DEPLOY, 'workflow_dispatch', main).publish, true);
  const elsewhere = publishes(DEFAULT_DEPLOY, 'workflow_dispatch', 'refs/heads/try-something');
  assert.equal(elsewhere.publish, false);
  assert.match(elsewhere.why, /this is try-something; the site is published from main/);
});

test('the branch comes from the config', () => {
  const deploy = { branch: 'master', onPush: true };
  assert.equal(publishes(deploy, 'push', 'refs/heads/master').publish, true);
  assert.equal(publishes(deploy, 'push', main).publish, false);
  assert.equal(publishes(deploy, 'push', 'refs/heads/master-2').publish, false, 'the whole name, not its beginning');
  assert.equal(publishes(deploy, 'push', 'refs/tags/master').publish, false, 'a tag of the same name is not the branch');
  assert.equal(publishes({ branch: 'release/site', onPush: true }, 'push', 'refs/heads/release/site').publish, true);
});

test('a pull request is never published, nor a run started any other way', () => {
  const on = { branch: 'main', onPush: true };
  assert.equal(publishes(on, 'pull_request', 'refs/pull/7/merge').publish, false);
  assert.equal(publishes(on, 'pull_request', main).publish, false);
  assert.equal(publishes(on, 'schedule', main).publish, false);
  assert.equal(publishes(on, '', '').publish, false, 'run outside a workflow');
});
