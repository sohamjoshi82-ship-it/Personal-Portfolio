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

export function selectAndMapGitHubRepos(
  repos: GitHubRepoResponse[],
  maxCount = 6,
  sortBy: RepoSortMode = 'stars',
): PortfolioProject[] {
  const nonArchived = repos.filter((repo) => !repo.archived);
  const original = nonArchived.filter((repo) => !repo.fork);
  const pool = original.length >= Math.min(3, maxCount) ? original : nonArchived;

  const sorted = [...pool].sort((a, b) => {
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

  return sorted.slice(0, maxCount).map((repo, index) => {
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
      topics: Array.isArray(repo.topics) ? repo.topics.slice(0, 4) : [],
      accentColor: ACCENT_PALETTE[index % ACCENT_PALETTE.length],
    };
  });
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
}

export interface GitHubFetchResult {
  profile: PortfolioProfile;
  projects: PortfolioProject[];
  usedFallback: boolean;
  fromCache: boolean;
  errorMessage: string | null;
}

export async function fetchGitHubPortfolio(
  rawUsername: string,
  options: GitHubFetchOptions = {},
): Promise<GitHubFetchResult> {
  const { sortBy = 'stars', forceRefresh = false, maxCount = 6 } = options;
  const username = sanitizeGitHubUsername(rawUsername);
  if (!username) {
    return {
      profile: FALLBACK_PROFILE,
      projects: FALLBACK_PROJECTS,
      usedFallback: true,
      fromCache: false,
      errorMessage: 'Enter a valid GitHub username (letters, numbers, or hyphens).',
    };
  }

  if (!forceRefresh) {
    const cached = readGitHubCache(username);
    if (cached) {
      const mapped = selectAndMapGitHubRepos(cached.repos, maxCount, sortBy);
      if (mapped.length > 0) {
        return {
          profile: mapGitHubUserToProfile(cached.user),
          projects: mapped,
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
    const projects = selectAndMapGitHubRepos(repoList, maxCount, sortBy);

    if (projects.length === 0) {
      return {
        profile: mapGitHubUserToProfile(userJson),
        projects: FALLBACK_PROJECTS,
        usedFallback: true,
        fromCache: false,
        errorMessage: `"${username}" has no public repositories yet. Showing showcase projects.`,
      };
    }

    return {
      profile: mapGitHubUserToProfile(userJson),
      projects,
      usedFallback: false,
      fromCache: false,
      errorMessage: null,
    };
  } catch {
    return {
      profile: FALLBACK_PROFILE,
      projects: FALLBACK_PROJECTS,
      usedFallback: true,
      fromCache: false,
      errorMessage: 'Could not reach GitHub right now. Showing showcase projects.',
    };
  }
}
