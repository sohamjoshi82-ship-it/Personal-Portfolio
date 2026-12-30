import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSkillsFromProfiles } from './skillsBuilder';
import { sanitizeLeetCodeUsername } from './leetcode';
import {
  sanitizeLinkedInUrl,
  parseLinkedInSkillsText,
  parseLinkedInExportJson,
} from './linkedin';

test('buildSkillsFromProfiles derives languages and topics from GitHub repos', () => {
  const skills = buildSkillsFromProfiles({
    githubUsername: 'alice',
    githubRepos: [
      { id: 1, name: 'engine', language: 'TypeScript', stargazers_count: 120, topics: ['webgl', 'threejs'] },
      { id: 2, name: 'cli', language: 'TypeScript', stargazers_count: 45, topics: ['nodejs'] },
      { id: 3, name: 'ml-lab', language: 'Python', stargazers_count: 80, topics: ['pytorch'] },
      { id: 4, name: 'shader-pack', language: 'GLSL', stargazers_count: 30 },
    ],
    maxSkills: 8,
  });

  assert.ok(skills.length >= 4);
  assert.equal(skills[0].name, 'TypeScript');
  assert.equal(skills[0].source, 'github');
  assert.equal(skills[0].years, '2 repos');
  assert.ok(skills.some((s) => s.name === 'Python'));
  assert.ok(skills.some((s) => s.name === 'WebGL'));
});

test('buildSkillsFromProfiles blends LeetCode and LinkedIn skills without duplicates', () => {
  const skills = buildSkillsFromProfiles({
    githubUsername: 'bob',
    githubRepos: [
      { id: 1, name: 'web', language: 'TypeScript', stargazers_count: 10 },
      { id: 2, name: 'api', language: 'Python', stargazers_count: 20 },
    ],
    leetcode: {
      username: 'bob_lc',
      realName: 'Bob',
      avatarUrl: '',
      aboutMe: '',
      ranking: 12500,
      reputation: 4,
      totalSolved: 410,
      easySolved: 150,
      mediumSolved: 210,
      hardSolved: 50,
      contestRating: 1842,
      contestAttended: 12,
      contestTopPercentage: 6.2,
      topTags: [{ tagName: 'Dynamic Programming', tagSlug: 'dynamic-programming', problemsSolved: 64 }],
      profileUrl: 'https://leetcode.com/u/bob_lc/',
      fetchedAt: Date.now(),
    },
    linkedin: {
      profileUrl: 'https://www.linkedin.com/in/bob-dev',
      handle: 'bob-dev',
      fullName: 'Bob Dev',
      headline: 'CSE Student',
      company: 'Acme',
      location: 'Pune',
      about: '',
      skills: ['TypeScript', 'System Design', 'Docker'],
      updatedAt: Date.now(),
    },
    maxSkills: 8,
  });

  assert.ok(skills.some((s) => s.source === 'leetcode' && s.years === '410 solved'));
  assert.ok(skills.some((s) => s.source === 'leetcode' && s.shortLabel === 'DP'));
  assert.ok(skills.some((s) => s.source === 'linkedin' && s.name === 'System Design'));
  // TypeScript already came from GitHub, so LinkedIn duplicate should be skipped
  assert.equal(skills.filter((s) => s.name.toLowerCase() === 'typescript').length, 1);
});

test('sanitizeLeetCodeUsername extracts handle from URLs and strips bad chars', () => {
  assert.equal(sanitizeLeetCodeUsername('https://leetcode.com/u/neal_wu/'), 'neal_wu');
  assert.equal(sanitizeLeetCodeUsername('@lee-215'), 'lee-215');
  assert.equal(sanitizeLeetCodeUsername('bad user!<>'), 'baduser');
});

test('sanitizeLinkedInUrl accepts linkedin.com/in URLs and rejects unsafe hosts', () => {
  assert.deepEqual(sanitizeLinkedInUrl('https://linkedin.com/in/arjun-mehta'), {
    url: 'https://www.linkedin.com/in/arjun-mehta',
    handle: 'arjun-mehta',
  });
  assert.deepEqual(sanitizeLinkedInUrl('arjun-mehta'), {
    url: 'https://www.linkedin.com/in/arjun-mehta',
    handle: 'arjun-mehta',
  });
  assert.equal(sanitizeLinkedInUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeLinkedInUrl('https://evil.example/in/fake'), null);
});

test('parseLinkedInSkillsText and parseLinkedInExportJson parse cleanly', () => {
  assert.deepEqual(parseLinkedInSkillsText('Docker, AWS · Docker, System Design\nKubernetes'), [
    'Docker',
    'AWS',
    'System Design',
    'Kubernetes',
  ]);
  const parsed = parseLinkedInExportJson(
    JSON.stringify({
      name: 'Riya Sharma',
      headline: 'CSE Undergrad',
      profileUrl: 'https://www.linkedin.com/in/riya-sharma',
      skills: [{ name: 'Cloud' }, 'System Design'],
    }),
  );
  assert.equal(parsed?.fullName, 'Riya Sharma');
  assert.equal(parsed?.handle, 'riya-sharma');
  assert.deepEqual(parsed?.skills, ['Cloud', 'System Design']);
});
