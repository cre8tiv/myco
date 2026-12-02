// Builds the shortlinks fixture for the end-to-end run: the service repository with its
// signed-off design package, and the docs-site repository the package's last slice lands in.
//
// Both come from git bundles so the commit SHAs the package records still exist. The
// package was produced by a real design-team run (see fixtures/shortlinks/README.md).
// The scaffold then commits an engineering profile on top, as /init-team would have.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'shortlinks');

/** The commit the design package was signed off at. */
export const SIGNED_OFF = '5a901e9';

const git = (cwd, ...args) =>
  execFileSync('git', ['-c', 'user.name=fixture', '-c', 'user.email=fixture@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8' }).trim();

/**
 * @param {string} root an empty directory; the two repositories are created inside it
 * @returns {{repo: string, docs: string, package: string}} paths of the service repository, the docs repository and the package
 */
export function scaffoldShortlinks(root) {
  const repo = join(root, 'shortlinks-trial');
  // The package's Codebases table names the docs repository as a sibling directory.
  const docs = join(root, 'shortlinks-docs-trial');
  mkdirSync(root, { recursive: true });
  git(root, 'clone', '-q', '-b', 'main', join(FIXTURE, 'shortlinks-trial.bundle'), repo);
  git(root, 'clone', '-q', '-b', 'main', join(FIXTURE, 'shortlinks-docs-trial.bundle'), docs);
  copyFileSync(join(FIXTURE, 'project.md'), join(repo, '.claude', 'team', 'project.md'));
  git(repo, 'add', '.claude/team/project.md');
  git(repo, 'commit', '-q', '-m', 'Add the engineering team profile');
  // The clone's origin is a bundle that predates the profile commit. An isolated agent's worktree
  // starts from origin/main, so with the remote left in place it would start without project.md.
  // The package says the service repository has no remote anyway.
  git(repo, 'remote', 'remove', 'origin');
  git(docs, 'remote', 'remove', 'origin');
  return { repo, docs, package: join(repo, 'docs', 'design', 'short-links') };
}
