import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GitHubRepoResponse,
  mapAllGitHubRepos,
  selectAndMapGitHubRepos,
} from './github';
import {
  buildPortfolioBackupJson,
  parsePortfolioBackupJson,
  sanitizePinnedRepoList,
} from './portfolioBackup';
import { buildPortfolioShareUrl, parsePortfolioShareParams } from './shareLink';

const SAMPLE_REPOS: GitHubRepoResponse[] = [
  { id: 1, name: 'top-star', stargazers_count: 500, language: 'TypeScript', updated_at: '2025-01-01T00:00:00Z' },
  { id: 2, name: 'second-star', stargazers_count: 300, language: 'Python', updated_at: '2025-03-01T00:00:00Z' },
  { id: 3, name: 'my-fork-demo', stargazers_count: 10, fork: true, language: 'Rust', updated_at: '2025-05-01T00:00:00Z' },
  { id: 4, name: 'archived-old', stargazers_count: 999, archived: true, language: 'Go', updated_at: '2020-01-01T00:00:00Z' },
  { id: 5, name: 'recent-lab', stargazers_count: 40, language: 'C++', updated_at: '2026-01-01T00:00:00Z' },
];

describe('project pinning & archive helpers', () => {
  it('places pinned repos first in curated order and includes pinned forks', () => {
    const selected = selectAndMapGitHubRepos(SAMPLE_REPOS, 4, 'stars', [
      'my-fork-demo',
      'recent-lab',
    ]);
    assert.deepEqual(
      selected.map((p) => p.name),
      ['my-fork-demo', 'recent-lab', 'top-star', 'second-star'],
    );
  });

  it('mapAllGitHubRepos excludes archived repos and sorts by stars or updated date', () => {
    const byStars = mapAllGitHubRepos(SAMPLE_REPOS, 'stars');
    assert.equal(byStars.some((r) => r.name === 'archived-old'), false);
    assert.equal(byStars[0].name, 'top-star');

    const byRecent = mapAllGitHubRepos(SAMPLE_REPOS, 'updated');
    assert.equal(byRecent[0].name, 'recent-lab');
  });

  it('sanitizes pinned repo lists (dedupe, max 6, strip invalid chars)', () => {
    const cleaned = sanitizePinnedRepoList([
      'alpha',
      'ALPHA',
      'repo/../../bad',
      'beta',
      'gamma',
      'delta',
      'epsilon',
      'zeta',
      'eta',
    ]);
    assert.equal(cleaned.length, 6);
    assert.equal(cleaned[0], 'alpha');
    assert.equal(cleaned[1], 'repobad');
    assert.equal(cleaned.includes('eta'), false);
  });
});

describe('share URL pins & JSON backup round-trip', () => {
  it('round-trips pinned repos safely through share URL params', () => {
    const url = buildPortfolioShareUrl('https://portfolio.example.com/', {
      githubUsername: 'octocat',
      pinnedRepos: ['hello-world', 'shader_lab'],
      theme: 'dark',
      visitorView: true,
    });
    const parsed = parsePortfolioShareParams(new URL(url).search);
    assert.deepEqual(parsed.pinnedRepos, ['hello-world', 'shader_lab']);
    assert.equal(parsed.visitorView, true);
  });

  it('exports and sanitizes imported JSON backup payloads', () => {
    const json = buildPortfolioBackupJson({
      githubUsername: 'octocat',
      pinnedRepos: ['alpha', 'beta'],
      leetcodeUsername: 'lc_user',
      linkedinProfile: {
        profileUrl: 'https://www.linkedin.com/in/demo-student/',
        handle: 'demo-student',
        fullName: 'Demo Student',
        headline: 'CSE Undergraduate',
        company: 'State Tech',
        location: 'Austin, TX',
        about: 'Building systems',
        skills: ['Docker', 'Distributed Systems'],
        updatedAt: 1,
      },
      resumeProfile: {
        fullName: 'Demo Student',
        headline: 'CSE Undergraduate',
        email: 'demo@example.com',
        location: 'Austin, TX',
        university: 'State Tech',
        degree: 'B.S. CS',
        graduationYear: '2026',
        gpa: '3.9',
        about: 'Focus on graphics & systems',
        experiences: [],
        achievements: ['Hackathon Winner'],
        coursework: ['OS', 'Networks'],
        resumeUrl: 'https://example.com/resume.pdf',
        updatedAt: 1,
      },
      theme: 'light',
    });

    const restored = parsePortfolioBackupJson(json);
    assert.ok(restored);
    assert.equal(restored.githubUsername, 'octocat');
    assert.deepEqual(restored.pinnedRepos, ['alpha', 'beta']);
    assert.equal(restored.theme, 'light');
    assert.equal(restored.resumeProfile?.email, 'demo@example.com');
    assert.equal(restored.resumeProfile?.resumeUrl, 'https://example.com/resume.pdf');

    // Reject unsafe URLs & malformed JSON
    const unsafe = parsePortfolioBackupJson(
      JSON.stringify({
        resumeProfile: { resumeUrl: 'javascript:alert(1)', email: 'not-an-email' },
      }),
    );
    assert.equal(unsafe?.resumeProfile?.resumeUrl, '');
    assert.equal(unsafe?.resumeProfile?.email, '');
    assert.equal(parsePortfolioBackupJson('{bad json'), null);
  });
});
