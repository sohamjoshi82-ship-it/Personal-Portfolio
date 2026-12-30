import { LeetCodeProfile, LinkedInProfile, SkillItem } from '../types/portfolio';
import { GitHubRepoResponse, formatCompactNumber, getLanguageColor } from './github';

const TOPIC_DISPLAY_MAP: Record<string, string> = {
  webgl: 'WebGL',
  webgl2: 'WebGL2',
  threejs: 'Three.js',
  'three-js': 'Three.js',
  typescript: 'TypeScript',
  javascript: 'JavaScript',
  reactjs: 'React',
  react: 'React',
  nextjs: 'Next.js',
  nodejs: 'Node.js',
  express: 'Express',
  python: 'Python',
  cpp: 'C++',
  glsl: 'GLSL',
  shaders: 'Shaders',
  shader: 'Shaders',
  html5: 'HTML5',
  css3: 'CSS3',
  tailwindcss: 'Tailwind',
  'machine-learning': 'ML',
  'deep-learning': 'Deep Learning',
  pytorch: 'PyTorch',
  tensorflow: 'TensorFlow',
  sql: 'SQL',
  postgresql: 'PostgreSQL',
  mongodb: 'MongoDB',
  docker: 'Docker',
  kubernetes: 'K8s',
  graphql: 'GraphQL',
  dsa: 'DSA',
  algorithms: 'Algorithms',
  'data-structures': 'DSA',
  'computer-vision': 'Vision',
  ai: 'AI',
  api: 'APIs',
  'rest-api': 'REST APIs',
  vr: 'WebXR',
  webxr: 'WebXR',
  canvas: 'Canvas',
  svg: 'SVG',
  '3d': '3D',
  gltf: 'glTF',
  draco: 'Draco',
  'game-dev': 'Game Dev',
  game: 'Game Dev',
  'game-engine': 'Game Dev',
  rust: 'Rust',
  go: 'Go',
  golang: 'Go',
  java: 'Java',
  kotlin: 'Kotlin',
  swift: 'Swift',
  linux: 'Linux',
  git: 'Git',
};

const SKILL_COLORS = [
  '#e09a48',
  '#4f96e8',
  '#38bdf8',
  '#34d399',
  '#a78bfa',
  '#f472b6',
  '#fbbf24',
  '#fb923c',
];

function prettifyTopicLabel(slug: string): string {
  const lower = slug.trim().toLowerCase();
  if (TOPIC_DISPLAY_MAP[lower]) return TOPIC_DISPLAY_MAP[lower];
  return lower
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .slice(0, 14);
}

function makeShortLabel(label: string): string {
  const clean = label.trim();
  if (clean.length <= 12) return clean;
  // Common abbreviations for crisp 3D dial typography
  const abbrevs: Array<[RegExp, string]> = [
    [/data structures.*algorithms/i, 'DSA'],
    [/machine learning/i, 'ML'],
    [/deep learning/i, 'Deep ML'],
    [/artificial intelligence/i, 'AI'],
    [/system design/i, 'Sys Design'],
    [/object[- ]oriented/i, 'OOP'],
    [/computer networks?/i, 'Networks'],
    [/operating systems?/i, 'OS'],
    [/dynamic programming/i, 'DP'],
    [/binary search/i, 'Bin Search'],
    [/sliding window/i, 'Sliding Win'],
    [/two pointers/i, '2 Pointers'],
    [/hash table/i, 'Hash Maps'],
    [/linked list/i, 'Linked List'],
    [/actionscript/i, 'ActionScr'],
    [/objective-c/i, 'Obj-C'],
  ];
  for (const [pattern, short] of abbrevs) {
    if (pattern.test(clean)) return short;
  }
  return clean.split(/\s+/)[0].slice(0, 12);
}

interface AggregateEntry {
  key: string;
  label: string;
  kind: 'language' | 'topic';
  repoCount: number;
  totalStars: number;
  score: number;
  topRepos: string[];
  color: string;
}

/**
 * Pure deterministic builder deriving 3D skill medallions directly from the
 * user's live GitHub repositories (languages + topics), optionally enriched
 * with live LeetCode problem-solving stats and synced LinkedIn skills.
 */
export function buildSkillsFromProfiles(params: {
  githubUsername: string;
  githubRepos: GitHubRepoResponse[];
  leetcode?: LeetCodeProfile | null;
  linkedin?: LinkedInProfile | null;
  fallbackSkills?: SkillItem[];
  maxSkills?: number;
}): SkillItem[] {
  const {
    githubUsername,
    githubRepos,
    leetcode = null,
    linkedin = null,
    fallbackSkills = [],
    maxSkills = 8,
  } = params;

  const profileUrl = `https://github.com/${encodeURIComponent(githubUsername || '')}`;
  const nonArchived = githubRepos.filter((r) => !r.archived);
  const original = nonArchived.filter((r) => !r.fork);
  const repoPool = original.length >= 2 ? original : nonArchived;

  const langMap = new Map<string, AggregateEntry>();
  const topicMap = new Map<string, AggregateEntry>();

  const bumpEntry = (
    map: Map<string, AggregateEntry>,
    key: string,
    label: string,
    kind: 'language' | 'topic',
    repoName: string,
    stars: number,
    color: string,
  ) => {
    const existing = map.get(key);
    const weight = 1 + Math.log10(Math.max(stars, 1) + 1) * 0.45;
    if (existing) {
      existing.repoCount += 1;
      existing.totalStars += stars;
      existing.score += weight;
      if (existing.topRepos.length < 4 && !existing.topRepos.includes(repoName)) {
        existing.topRepos.push(repoName);
      }
    } else {
      map.set(key, {
        key,
        label,
        kind,
        repoCount: 1,
        totalStars: stars,
        score: weight,
        topRepos: [repoName],
        color,
      });
    }
  };

  // Sort repos by stars so topRepos captures the user's most notable projects
  const sortedRepos = [...repoPool].sort(
    (a, b) => (b.stargazers_count ?? 0) - (a.stargazers_count ?? 0),
  );

  for (const repo of sortedRepos) {
    const stars = repo.stargazers_count ?? 0;
    if (repo.language && repo.language.trim()) {
      const lang = repo.language.trim();
      bumpEntry(
        langMap,
        lang.toLowerCase(),
        lang,
        'language',
        repo.name,
        stars,
        getLanguageColor(lang),
      );
    }

    if (Array.isArray(repo.topics)) {
      const seenTopic = new Set<string>();
      for (const rawTopic of repo.topics) {
        const slug = String(rawTopic || '').trim().toLowerCase();
        if (!slug || slug.length < 2 || seenTopic.has(slug)) continue;
        seenTopic.add(slug);
        // Skip topics that duplicate a primary language already counted
        if (langMap.has(slug)) continue;
        const label = prettifyTopicLabel(slug);
        if (langMap.has(label.toLowerCase())) continue;
        bumpEntry(
          topicMap,
          label.toLowerCase(),
          label,
          'topic',
          repo.name,
          stars,
          SKILL_COLORS[topicMap.size % SKILL_COLORS.length],
        );
      }
    }
  }

  const githubEntries: SkillItem[] = [];
  const sortedLangs = Array.from(langMap.values()).sort((a, b) => b.score - a.score);
  const sortedTopics = Array.from(topicMap.values()).sort((a, b) => b.score - a.score);

  const usedLabels = new Set<string>();

  const toGitHubSkill = (entry: AggregateEntry, colorIdx: number): SkillItem => {
    const repoWord = entry.repoCount === 1 ? 'repo' : 'repos';
    const dialSubLabel = `${entry.repoCount} ${repoWord}`;
    const starText =
      entry.totalStars > 0 ? ` (${formatCompactNumber(entry.totalStars)} total stars)` : '';
    const sampleText =
      entry.topRepos.length > 0 ? ` Highlighted in ${entry.topRepos.slice(0, 3).join(', ')}.` : '';

    return {
      id: `gh-${entry.kind}-${entry.key.replace(/[^a-z0-9]+/g, '-')}`,
      name: entry.label,
      shortLabel: makeShortLabel(entry.label),
      category: entry.kind === 'language' ? 'GitHub Language' : 'GitHub Topic',
      years: dialSubLabel,
      summary: `Derived live from @${githubUsername}'s GitHub ${entry.kind === 'language' ? 'repositories' : 'repository topics'}: ${entry.repoCount} ${repoWord}${starText}.${sampleText}`,
      tools: entry.topRepos.slice(0, 4),
      color: entry.kind === 'language' && entry.color !== '#94a3b8' ? entry.color : SKILL_COLORS[colorIdx % SKILL_COLORS.length],
      source: 'github',
      sourceUrl: profileUrl,
      breakdown: [
        { label: 'Repos', value: String(entry.repoCount) },
        ...(entry.totalStars > 0
          ? [{ label: 'Stars', value: formatCompactNumber(entry.totalStars) }]
          : []),
      ],
    };
  };

  sortedLangs.forEach((entry, idx) => {
    const norm = entry.label.toLowerCase();
    if (usedLabels.has(norm)) return;
    usedLabels.add(norm);
    githubEntries.push(toGitHubSkill(entry, idx));
  });

  sortedTopics.forEach((entry, idx) => {
    const norm = entry.label.toLowerCase();
    if (usedLabels.has(norm)) return;
    usedLabels.add(norm);
    githubEntries.push(toGitHubSkill(entry, sortedLangs.length + idx));
  });

  // Build optional LeetCode skill dials (up to 2 slots when synced)
  const leetcodeSkills: SkillItem[] = [];
  if (leetcode && leetcode.totalSolved > 0) {
    leetcodeSkills.push({
      id: 'lc-overall',
      name: 'LeetCode DSA',
      shortLabel: 'LeetCode',
      category: 'LeetCode Profile',
      years: `${leetcode.totalSolved} solved`,
      summary: `Live problem-solving record for @${leetcode.username} on LeetCode: ${leetcode.easySolved} Easy, ${leetcode.mediumSolved} Medium, and ${leetcode.hardSolved} Hard problems solved.${leetcode.contestRating ? ` Contest rating: ${Math.round(leetcode.contestRating)}.` : ''}`,
      tools: leetcode.topTags.slice(0, 4).map((t) => t.tagName),
      color: '#f59e0b',
      source: 'leetcode',
      sourceUrl: leetcode.profileUrl,
      breakdown: [
        { label: 'Easy', value: String(leetcode.easySolved) },
        { label: 'Med', value: String(leetcode.mediumSolved) },
        { label: 'Hard', value: String(leetcode.hardSolved) },
        ...(leetcode.contestRating
          ? [{ label: 'Rating', value: String(Math.round(leetcode.contestRating)) }]
          : []),
      ],
    });

    if (leetcode.topTags.length > 0) {
      const topTag = leetcode.topTags[0];
      const tagNorm = topTag.tagName.toLowerCase();
      if (!usedLabels.has(tagNorm)) {
        leetcodeSkills.push({
          id: `lc-tag-${topTag.tagSlug}`,
          name: topTag.tagName,
          shortLabel: makeShortLabel(topTag.tagName),
          category: 'LeetCode Top Tag',
          years: `${topTag.problemsSolved} solved`,
          summary: `Strongest problem category on @${leetcode.username}'s LeetCode profile with ${topTag.problemsSolved} accepted solutions.`,
          tools: leetcode.topTags.slice(0, 4).map((t) => `${t.tagName} (${t.problemsSolved})`),
          color: '#fb923c',
          source: 'leetcode',
          sourceUrl: leetcode.profileUrl,
          breakdown: [
            { label: 'Solved', value: String(topTag.problemsSolved) },
            ...(leetcode.ranking
              ? [{ label: 'Rank', value: `#${formatCompactNumber(leetcode.ranking)}` }]
              : []),
          ],
        });
      }
    }
  }

  // Build optional LinkedIn skill dials (up to 2 unique slots when synced)
  const linkedinSkills: SkillItem[] = [];
  if (linkedin && linkedin.skills.length > 0) {
    for (const rawSkill of linkedin.skills) {
      const clean = rawSkill.trim();
      if (!clean) continue;
      const norm = clean.toLowerCase();
      if (usedLabels.has(norm) || linkedinSkills.length >= 2) continue;
      if (leetcodeSkills.some((s) => s.name.toLowerCase() === norm)) continue;
      linkedinSkills.push({
        id: `li-${norm.replace(/[^a-z0-9]+/g, '-')}`,
        name: clean,
        shortLabel: makeShortLabel(clean),
        category: 'LinkedIn Skill',
        years: 'Synced',
        summary: `Synced from ${linkedin.fullName || 'your'}'s LinkedIn profile${linkedin.headline ? ` (${linkedin.headline})` : ''}.`,
        tools: linkedin.skills.slice(0, 5),
        color: '#0ea5e9',
        source: 'linkedin',
        sourceUrl: linkedin.profileUrl || undefined,
      });
    }
  }

  // Reserve slots so GitHub stays primary while LeetCode & LinkedIn shine alongside it
  const reserveExternal = leetcodeSkills.length + linkedinSkills.length;
  const ghBudget = Math.max(maxSkills - reserveExternal, 0);
  const chosen: SkillItem[] = [
    ...githubEntries.slice(0, ghBudget),
    ...leetcodeSkills,
    ...linkedinSkills,
  ];

  // Fill any remaining budget with extra GitHub topics/languages before touching fallbacks
  for (let i = ghBudget; i < githubEntries.length && chosen.length < maxSkills; i++) {
    chosen.push(githubEntries[i]);
  }

  if (chosen.length === 0) {
    return fallbackSkills.slice(0, maxSkills);
  }

  return chosen.slice(0, maxSkills);
}
