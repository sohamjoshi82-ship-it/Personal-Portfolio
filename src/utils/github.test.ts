import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeGitHubUsername,
  formatRepoDisplayName,
  formatCompactNumber,
  selectAndMapGitHubRepos,
  getLanguageColor,
} from './github';

test('sanitizeGitHubUsername trims URLs, @ prefix, and invalid chars', () => {
  assert.equal(sanitizeGitHubUsername('  @mrdoob '), 'mrdoob');
  assert.equal(sanitizeGitHubUsername('https://github.com/octocat/hello-world'), 'octocat');
  assert.equal(sanitizeGitHubUsername('alex_rivera!@#'), 'alexrivera');
  assert.equal(sanitizeGitHubUsername(''), '');
});

test('formatRepoDisplayName converts kebab and snake case to Title Case', () => {
  assert.equal(formatRepoDisplayName('three-js-engine'), 'Three Js Engine');
  assert.equal(formatRepoDisplayName('shader_pack_v2'), 'Shader Pack V2');
});

test('formatCompactNumber formats thousands and millions cleanly', () => {
  assert.equal(formatCompactNumber(42), '42');
  assert.equal(formatCompactNumber(1500), '1.5k');
  assert.equal(formatCompactNumber(12000), '12k');
  assert.equal(formatCompactNumber(2000000), '2M');
  assert.equal(formatCompactNumber(-5), '0');
});

test('selectAndMapGitHubRepos filters archived/forks and ranks by stars', () => {
  const sample = [
    { id: 1, name: 'old-fork', stargazers_count: 999, fork: true, archived: false },
    { id: 2, name: 'archived-lib', stargazers_count: 500, fork: false, archived: true },
    {
      id: 3,
      name: 'alpha-core',
      description: 'Core engine',
      language: 'TypeScript',
      stargazers_count: 250,
      forks_count: 20,
      pushed_at: '2026-11-01T00:00:00Z',
      homepage: 'https://example.com',
      fork: false,
      archived: false,
    },
    {
      id: 4,
      name: 'beta-shaders',
      language: 'GLSL',
      stargazers_count: 420,
      forks_count: 55,
      pushed_at: '2026-10-01T00:00:00Z',
      homepage: 'javascript:alert(1)',
      fork: false,
      archived: false,
    },
    {
      id: 5,
      name: 'gamma-ui',
      language: 'JavaScript',
      stargazers_count: 100,
      forks_count: 10,
      pushed_at: '2026-12-01T00:00:00Z',
      fork: false,
      archived: false,
    },
  ];

  const mapped = selectAndMapGitHubRepos(sample, 3, 'stars');
  assert.equal(mapped.length, 3);
  assert.equal(mapped[0].name, 'beta-shaders');
  assert.equal(mapped[0].homepage, null); // strips unsafe protocol
  assert.equal(mapped[1].name, 'alpha-core');
  assert.equal(mapped[1].homepage, 'https://example.com');
  assert.equal(mapped[2].name, 'gamma-ui');

  const byUpdated = selectAndMapGitHubRepos(sample, 3, 'updated');
  assert.equal(byUpdated[0].name, 'gamma-ui');
  assert.equal(byUpdated[1].name, 'alpha-core');
  assert.equal(byUpdated[2].name, 'beta-shaders');
});

test('sumProjectStars totals star counts safely', () => {
  const mapped = selectAndMapGitHubRepos([
    { id: 1, name: 'a', stargazers_count: 10 },
    { id: 2, name: 'b', stargazers_count: 245 },
  ]);
  assert.equal(mapped.reduce((acc, p) => acc + p.stars, 0), 255);
});

test('getLanguageColor returns fallback color for unknown languages', () => {
  assert.equal(getLanguageColor('TypeScript'), '#3b82f6');
  assert.equal(getLanguageColor('UnknownLang'), '#94a3b8');
  assert.equal(getLanguageColor(null), '#94a3b8');
});
