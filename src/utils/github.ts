import { PortfolioProfile, PortfolioProject, RepoSortMode } from '../types/portfolio';
import { FALLBACK_PROFILE, FALLBACK_PROJECTS } from '../data/fallbackPortfolio';

export interface GitHubUserResponse {
  login: string;
  name?: string | null;
  bio?: string | null;
  location?: string | null;
  company?: string | null;
  public_repos?: number;
  followers?: number;
  html_url?: string;
  avatar_url?: string;
}

export interface GitHubRepoResponse {
  id: number;
  name: string;
  description?: string | null;
  language?: string | null;
  stargazers_count?: number;
  forks_count?: number;
  updated_at?: string;
  pushed_at?: string;
  html_url?: string;
  homepage?: string | null;
  topics?: string[];
  fork?: boolean;
  archived?: boolean;
}

const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: '#3b82f6',
  JavaScript: '#eab308',
  Python: '#22c55e',
  Rust: '#f97316',
  Go: '#06b6d4',
  GLSL: '#a78bfa',
  HTML: '#f43f5e',
  CSS: '#6366f1',
  'C++': '#ec4899',
  C: '#94a3b8',
  ShaderLab: '#8b5cf6',
  Vue: '#10b981',
  Swift: '#fb923c',
  Kotlin: '#c084fc',
  Ruby: '#ef4444',
  Java: '#f59e0b',
};

const ACCENT_PALETTE = [
  '#d9a05b',
  '#4f96e8',
  '#34d399',
  '#a78bfa',
  '#f472b6',
  '#fbbf24',
  '#38bdf8',
  '#fb923c',
];

export function sanitizeGitHubUsername(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^@+/, '')
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .split('/')[0]
    .replace(/[^a-zA-Z0-9-]/g, '');
  return cleaned.slice(0, 39);
}

export function getLanguageColor(language: string | null | undefined): string {
  if (!language) return '#94a3b8';
  return LANGUAGE_COLORS[language] || '#94a3b8';
}

export function formatRepoDisplayName(repoName: string): string {
  return repoName
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '0';
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(Math.round(value));
}

export function formatUpdatedDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Recent';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });
}

export function mapGitHubUserToProfile(user: GitHubUserResponse): PortfolioProfile {
  return {
    username: user.login,
    name: user.name?.trim() || user.login,
    bio:
      user.bio?.trim() ||
      'Software engineer and creative builder sharing open-source experiments.',
    location: user.location?.trim() || '',
    company: user.company?.trim().replace(/^@/, '') || '',
    publicRepos: user.public_repos ?? 0,
    followers: user.followers ?? 0,
    htmlUrl: user.html_url || `https://github.com/${encodeURIComponent(user.login)}`,
    avatarUrl: user.avatar_url || '',
    isLive: true,
  };
}

function mapRepoToProject(repo: GitHubRepoResponse, index: number): PortfolioProject {
  const language = repo.language || 'Code';
  const safeHomepage =
    repo.homepage && /^https?:\/\//i.test(repo.homepage.trim())
      ? repo.homepage.trim()
      : null;

  return {
    id: String(repo.id),
    name: repo.name,
    displayName: formatRepoDisplayName(repo.name),
    description:
      repo.description?.trim() ||
      `Open-source ${language} repository maintained on GitHub.`,
    language,
    languageColor: getLanguageColor(language),
    stars: repo.stargazers_count ?? 0,
    forks: repo.forks_count ?? 0,
    updatedAt: repo.pushed_at || repo.updated_at || new Date().toISOString(),
    htmlUrl: repo.html_url || `https://github.com/${encodeURIComponent(repo.name)}`,
    homepage: safeHomepage,
    topics: Array.isArray(repo.topics) ? repo.topics.slice(0, 6) : [],
    accentColor: ACCENT_PALETTE[index % ACCENT_PALETTE.length],
  };
}

export function mapAllGitHubRepos(
  repos: GitHubRepoResponse[],
  sortBy: RepoSortMode = 'stars',
): PortfolioProject[] {
  const nonArchived = repos.filter((repo) => !repo.archived);
  const sorted = [...nonArchived].sort((a, b) => {
    const dateA = new Date(a.pushed_at || a.updated_at || 0).getTime();
    const dateB = new Date(b.pushed_at || b.updated_at || 0).getTime();
    const starDiff = (b.stargazers_count ?? 0) - (a.stargazers_count ?? 0);

    if (sortBy === 'updated') {
      if (dateB !== dateA) return dateB - dateA;
      return starDiff;
    }
    if (starDiff !== 0) return starDiff;
    return dateB - dateA;
  });

  return sorted.map((repo, index) => mapRepoToProject(repo, index));
}

export function selectAndMapGitHubRepos(
  repos: GitHubRepoResponse[],
  maxCount = 6,
  sortBy: RepoSortMode = 'stars',
  pinnedRepoNames: string[] = [],
): PortfolioProject[] {
  const nonArchived = repos.filter((repo) => !repo.archived);
  const original = nonArchived.filter((repo) => !repo.fork);
  const basePool = original.length >= Math.min(3, maxCount) ? original : nonArchived;

  const sorted = [...basePool].sort((a, b) => {
    const dateA = new Date(a.pushed_at || a.updated_at || 0).getTime();
    const dateB = new Date(b.pushed_at || b.updated_at || 0).getTime();
    const starDiff = (b.stargazers_count ?? 0) - (a.stargazers_count ?? 0);

    if (sortBy === 'updated') {
      if (dateB !== dateA) return dateB - dateA;
      return starDiff;
    }
    if (starDiff !== 0) return starDiff;
    return dateB - dateA;
  });

  const pinnedSet = pinnedRepoNames
    .map((n) => n.trim().toLowerCase())
    .filter(Boolean);

  if (pinnedSet.length === 0) {
    return sorted.slice(0, maxCount).map((repo, index) => mapRepoToProject(repo, index));
  }

  // Pull user-pinned repos first in curated order (even if fork), then fill remaining slots
  const chosen: GitHubRepoResponse[] = [];
  const chosenIds = new Set<number>();

  for (const pinName of pinnedSet) {
    if (chosen.length >= maxCount) break;
    const match = nonArchived.find((r) => r.name.toLowerCase() === pinName && !chosenIds.has(r.id));
    if (match) {
      chosen.push(match);
      chosenIds.add(match.id);
    }
  }

  for (const repo of sorted) {
    if (chosen.length >= maxCount) break;
    if (!chosenIds.has(repo.id)) {
      chosen.push(repo);
      chosenIds.add(repo.id);
    }
  }

  return chosen.map((repo, index) => mapRepoToProject(repo, index));
}

export function sumProjectStars(projects: PortfolioProject[]): number {
  return projects.reduce((sum, p) => sum + (Number.isFinite(p.stars) ? p.stars : 0), 0);
}

interface CachedGitHubPayload {
  timestamp: number;
  user: GitHubUserResponse;
  repos: GitHubRepoResponse[];
}

const CACHE_PREFIX = 'atelier_gh_cache_v1_';
const CACHE_TTL_MS = 10 * 60 * 1000;

function readGitHubCache(username: string): CachedGitHubPayload | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${username.toLowerCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedGitHubPayload;
    if (!parsed || typeof parsed.timestamp !== 'number' || !parsed.user || !Array.isArray(parsed.repos)) {
      return null;
    }
    if (Date.now() - parsed.timestamp > CACHE_TTL_MS) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeGitHubCache(username: string, user: GitHubUserResponse, repos: GitHubRepoResponse[]): void {
  try {
    const payload: CachedGitHubPayload = { timestamp: Date.now(), user, repos };
    localStorage.setItem(`${CACHE_PREFIX}${username.toLowerCase()}`, JSON.stringify(payload));
  } catch {
    // ignore quota errors
  }
}

export interface GitHubFetchOptions {
  sortBy?: RepoSortMode;
  forceRefresh?: boolean;
  maxCount?: number;
  pinnedRepoNames?: string[];
}

export interface GitHubFetchResult {
  profile: PortfolioProfile;
  projects: PortfolioProject[];
  rawRepos: GitHubRepoResponse[];
  usedFallback: boolean;
  fromCache: boolean;
  errorMessage: string | null;
}

export async function fetchGitHubPortfolio(
  rawUsername: string,
  options: GitHubFetchOptions = {},
): Promise<GitHubFetchResult> {
  const { sortBy = 'stars', forceRefresh = false, maxCount = 6, pinnedRepoNames = [] } = options;
  const username = sanitizeGitHubUsername(rawUsername);
  if (!username) {
    return {
      profile: FALLBACK_PROFILE,
      projects: FALLBACK_PROJECTS,
      rawRepos: [],
      usedFallback: true,
      fromCache: false,
      errorMessage: 'Enter a valid GitHub username (letters, numbers, or hyphens).',
    };
  }

  if (!forceRefresh) {
    const cached = readGitHubCache(username);
    if (cached) {
      const mapped = selectAndMapGitHubRepos(cached.repos, maxCount, sortBy, pinnedRepoNames);
      if (mapped.length > 0) {
        return {
          profile: mapGitHubUserToProfile(cached.user),
          projects: mapped,
          rawRepos: cached.repos,
          usedFallback: false,
          fromCache: true,
          errorMessage: null,
        };
      }
    }
  }

  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 7000);

    const [userRes, reposRes] = await Promise.all([
      fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, {
        signal: controller.signal,
        headers: { Accept: 'application/vnd.github+json' },
      }),
      fetch(
        `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&type=owner&sort=pushed`,
        {
          signal: controller.signal,
          headers: { Accept: 'application/vnd.github+json' },
        },
      ),
    ]);

    window.clearTimeout(timeoutId);

    if (userRes.status === 404) {
      return {
        profile: FALLBACK_PROFILE,
        projects: FALLBACK_PROJECTS,
        rawRepos: [],
        usedFallback: true,
        fromCache: false,
        errorMessage: `GitHub user "${username}" was not found. Showing showcase projects.`,
      };
    }

    if (!userRes.ok || !reposRes.ok) {
      const rateLimited = userRes.status === 403 || reposRes.status === 403;
      return {
        profile: { ...FALLBACK_PROFILE, username },
        projects: FALLBACK_PROJECTS,
        rawRepos: [],
        usedFallback: true,
        fromCache: false,
        errorMessage: rateLimited
          ? 'GitHub API rate limit reached. Showing showcase projects.'
          : 'GitHub returned an error. Showing showcase projects.',
      };
    }

    const userJson = (await userRes.json()) as GitHubUserResponse;
    const reposJson = (await reposRes.json()) as GitHubRepoResponse[];
    const repoList = Array.isArray(reposJson) ? reposJson : [];

    writeGitHubCache(username, userJson, repoList);
    const projects = selectAndMapGitHubRepos(repoList, maxCount, sortBy, pinnedRepoNames);

    if (projects.length === 0) {
      return {
        profile: mapGitHubUserToProfile(userJson),
        projects: FALLBACK_PROJECTS,
        rawRepos: repoList,
        usedFallback: true,
        fromCache: false,
        errorMessage: `"${username}" has no public repositories yet. Showing showcase projects.`,
      };
    }

    return {
      profile: mapGitHubUserToProfile(userJson),
      projects,
      rawRepos: repoList,
      usedFallback: false,
      fromCache: false,
      errorMessage: null,
    };
  } catch {
    return {
      profile: FALLBACK_PROFILE,
      projects: FALLBACK_PROJECTS,
      rawRepos: [],
      usedFallback: true,
      fromCache: false,
      errorMessage: 'Could not reach GitHub right now. Showing showcase projects.',
    };
  }
}

export function extractRepoOwnerAndName(htmlUrl: string, fallbackName: string): {
  owner: string;
  repo: string;
} | null {
  try {
    const parsed = new URL(htmlUrl);
    if (!/^([a-z0-9-]+\.)?github\.com$/i.test(parsed.hostname)) return null;
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length < 2) return null;
    const owner = sanitizeGitHubUsername(parts[0]);
    const repo = parts[1].replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 100);
    if (!owner || !repo) return null;
    return { owner, repo };
  } catch {
    if (!fallbackName) return null;
    return null;
  }
}

export function parseReadmeSummary(rawMarkdown: string): {
  excerpt: string;
  highlights: string[];
} {
  if (!rawMarkdown) return { excerpt: '', highlights: [] };

  // Strip HTML comments/tags, fenced code blocks, inline & reference badges/images, and ref definitions
  const stripped = rawMarkdown
    .replace(/```[\s\S]*?```/g, '\n')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/^\s*\[[^\]]+\]:\s*\S+.*$/gm, '')
    .replace(/\[!\[[^\]]*\](?:\([^)]*\)|\[[^\]]*\])\]\([^)]*\)/g, '')
    .replace(/\[!\[[^\]]*\](?:\([^)]*\)|\[[^\]]*\])\]\[[^\]]*\]/g, '')
    .replace(/!\[[^\]]*\](?:\([^)]*\)|\[[^\]]*\])/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1')
    .replace(/&mdash;|&#8212;/g, '—')
    .replace(/&ndash;|&#8211;/g, '–')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/&rsquo;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/[`*_~]/g, '');

  const lines = stripped.split(/\r?\n/).map((line) => line.trim());
  const paragraphs: string[] = [];
  const highlights: string[] = [];
  let buffer: string[] = [];

  const flushParagraph = () => {
    if (buffer.length > 0) {
      const joined = buffer.join(' ').replace(/\s+/g, ' ').trim();
      if (joined.length >= 24 && !/^https?:\/\//i.test(joined)) {
        paragraphs.push(joined);
      }
      buffer = [];
    }
  };

  for (const line of lines) {
    if (!line || /^[-=]{3,}$/.test(line)) {
      flushParagraph();
      continue;
    }
    if (/^#{1,6}\s+/.test(line)) {
      flushParagraph();
      continue;
    }
    if (/^[-*+•]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      flushParagraph();
      const bullet = line
        .replace(/^([-*+•]|\d+\.)\s+/, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (bullet.length >= 10 && bullet.length <= 140 && highlights.length < 4) {
        highlights.push(bullet);
      }
      continue;
    }
    if (/^>/.test(line)) {
      buffer.push(line.replace(/^>+\s*/, ''));
      continue;
    }
    buffer.push(line);
  }
  flushParagraph();

  const excerptRaw = paragraphs.slice(0, 2).join(' ');
  const excerpt =
    excerptRaw.length > 320 ? `${excerptRaw.slice(0, 317).trimEnd()}...` : excerptRaw;

  return { excerpt, highlights };
}

const readmePreviewCache = new Map<
  string,
  {
    excerpt: string;
    highlights: string[];
    languages: Array<{ name: string; pct: number }>;
    foundReadme: boolean;
  }
>();

export async function fetchRepoReadmePreview(
  htmlUrl: string,
  repoName: string,
): Promise<{
  excerpt: string;
  highlights: string[];
  languages: Array<{ name: string; pct: number }>;
  foundReadme: boolean;
}> {
  const target = extractRepoOwnerAndName(htmlUrl, repoName);
  if (!target) {
    return { excerpt: '', highlights: [], languages: [], foundReadme: false };
  }

  const cacheKey = `${target.owner.toLowerCase()}/${target.repo.toLowerCase()}`;
  const cached = readmePreviewCache.get(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 5500);

  try {
    const [readmeRes, langRes] = await Promise.all([
      fetch(
        `https://api.github.com/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/readme`,
        {
          signal: controller.signal,
          headers: { Accept: 'application/vnd.github.raw+json' },
        },
      ),
      fetch(
        `https://api.github.com/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/languages`,
        {
          signal: controller.signal,
          headers: { Accept: 'application/vnd.github+json' },
        },
      ),
    ]);

    let excerpt = '';
    let highlights: string[] = [];
    let foundReadme = false;
    if (readmeRes.ok) {
      const md = await readmeRes.text();
      const parsed = parseReadmeSummary(md.slice(0, 32000));
      excerpt = parsed.excerpt;
      highlights = parsed.highlights;
      foundReadme = Boolean(excerpt || highlights.length > 0);
    }

    let languages: Array<{ name: string; pct: number }> = [];
    if (langRes.ok) {
      const langJson = (await langRes.json()) as Record<string, number>;
      const entries = Object.entries(langJson).filter(([, bytes]) => typeof bytes === 'number' && bytes > 0);
      const total = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
      if (total > 0) {
        languages = entries
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4)
          .map(([name, bytes]) => ({
            name,
            pct: Math.max(1, Math.round((bytes / total) * 100)),
          }));
      }
    }

    const result = { excerpt, highlights, languages, foundReadme };
    if (readmePreviewCache.size >= 40) {
      const firstKey = readmePreviewCache.keys().next().value;
      if (firstKey) readmePreviewCache.delete(firstKey);
    }
    readmePreviewCache.set(cacheKey, result);
    return result;
  } catch {
    return { excerpt: '', highlights: [], languages: [], foundReadme: false };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
