import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPortfolioShareUrl, parsePortfolioShareParams } from './shareLink';
import { parseReadmeSummary } from './github';
import { parseExperienceLines, sanitizeWebUrl } from './resumeStorage';

test('buildPortfolioShareUrl encodes clean visitor link and parsePortfolioShareParams restores safely', () => {
  const url = buildPortfolioShareUrl('https://portfolio.example.com/', {
    githubUsername: 'octocat',
    leetcodeUsername: 'neal_wu',
    linkedin: {
      profileUrl: 'https://www.linkedin.com/in/arjun-mehta/',
      handle: 'arjun-mehta',
      fullName: 'Arjun Mehta',
      headline: 'CSE Student · Systems',
      company: 'PICT',
      location: 'Pune',
      about: '',
      skills: ['TypeScript', 'Docker'],
      updatedAt: 100,
    },
    resume: {
      fullName: 'Arjun Mehta',
      headline: 'CSE Student · Systems',
      email: 'arjun@example.com',
      location: 'Pune',
      university: 'PICT Pune',
      degree: 'B.E. Computer Engineering',
      graduationYear: '2026',
      gpa: '9.2',
      about: 'Systems engineer',
      experiences: [],
      achievements: [],
      coursework: [],
      resumeUrl: 'https://example.com/cv.pdf',
      updatedAt: 100,
    },
    theme: 'light',
    visitorView: true,
  });

  const parsed = parsePortfolioShareParams(new URL(url).search);
  assert.equal(parsed.githubUsername, 'octocat');
  assert.equal(parsed.leetcodeUsername, 'neal_wu');
  assert.equal(parsed.linkedinPatch?.handle, 'arjun-mehta');
  assert.deepEqual(parsed.linkedinPatch?.skills, ['TypeScript', 'Docker']);
  assert.equal(parsed.resumePatch?.university, 'PICT Pune');
  assert.equal(parsed.resumePatch?.resumeUrl, 'https://example.com/cv.pdf');
  assert.equal(parsed.theme, 'light');
  assert.equal(parsed.visitorView, true);
});

test('parsePortfolioShareParams and sanitizeWebUrl reject dangerous javascript: URLs', () => {
  assert.equal(sanitizeWebUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeWebUrl('data:text/html,hi'), '');
  assert.equal(sanitizeWebUrl('https://drive.google.com/file/cv.pdf'), 'https://drive.google.com/file/cv.pdf');

  const parsed = parsePortfolioShareParams('?gh=mrdoob&cv=javascript:alert(1)&li=javascript:alert(2)');
  assert.equal(parsed.githubUsername, 'mrdoob');
  assert.equal(parsed.resumePatch?.resumeUrl, undefined);
  assert.equal(parsed.linkedinPatch?.profileUrl, undefined);
});

test('parseReadmeSummary strips Markdown images, reference badges, HTML tags, and extracts clean excerpt & highlights', () => {
  const md = `
# Atelier Core
[![Build](https://img.shields.io/badge/build-passing-green)]()
[![NPM Package][npm]][npm-url] [![Discord][discord]][discord-url]
<img src="banner.png" />

[npm]: https://img.shields.io/npm/v/three
[npm-url]: https://npmjs.com/package/three

High-performance WebGL rendering engine built with TypeScript and GLSL shaders for interactive visualization.

## Features
- Smooth damped OrbitControls camera rig
- Automatic procedural canvas spec-plate textures
- Software WebGL sync-fence pacing for smooth rendering
`;
  const result = parseReadmeSummary(md);
  assert.ok(!result.excerpt.includes('[!['), 'should strip reference badges');
  assert.ok(!result.excerpt.includes('npm-url'), 'should strip reference urls');
  assert.match(result.excerpt, /^High-performance WebGL rendering engine/);
  assert.equal(result.highlights.length, 3);
  assert.equal(result.highlights[0], 'Smooth damped OrbitControls camera rig');
});

test('parseExperienceLines parses pipe-delimited engineering entries cleanly', () => {
  const entries = parseExperienceLines('SWE Intern | Cloud Lab | Summer 2025 | Reduced API p95 latency by 40%');
  assert.equal(entries.length, 1);
  assert.equal(entries[0].role, 'SWE Intern');
  assert.equal(entries[0].org, 'Cloud Lab');
  assert.equal(entries[0].period, 'Summer 2025');
});
