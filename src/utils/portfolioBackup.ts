import { LinkedInProfile, ResumeProfile, ThemeMode } from '../types/portfolio';
import { sanitizeGitHubUsername } from './github';
import { sanitizeLeetCodeUsername } from './leetcode';
import { parseLinkedInSkillsText, sanitizeLinkedInUrl } from './linkedin';
import { sanitizeEmail, sanitizeWebUrl } from './resumeStorage';

const PINNED_REPOS_KEY = 'atelier_3d_pinned_repos_v1';

export interface PortfolioBackupPayload {
  version: 1;
  exportedAt: string;
  githubUsername: string;
  pinnedRepos: string[];
  leetcodeUsername: string;
  linkedinProfile: LinkedInProfile | null;
  resumeProfile: ResumeProfile;
  theme: ThemeMode;
}

export function sanitizePinnedRepoList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const repo = item
      .trim()
      .replace(/[^a-zA-Z0-9._-]/g, '')
      .replace(/\.{2,}/g, '')
      .slice(0, 80);
    if (!repo) continue;
    const key = repo.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(repo);
    if (cleaned.length >= 6) break;
  }
  return cleaned;
}

export function loadSavedPinnedRepos(): string[] {
  try {
    const raw = localStorage.getItem(PINNED_REPOS_KEY);
    if (!raw) return [];
    return sanitizePinnedRepoList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function savePinnedRepos(repos: string[]): void {
  try {
    localStorage.setItem(PINNED_REPOS_KEY, JSON.stringify(sanitizePinnedRepoList(repos)));
  } catch {
    // ignore storage errors
  }
}

export function buildPortfolioBackupJson(state: {
  githubUsername: string;
  pinnedRepos: string[];
  leetcodeUsername: string;
  linkedinProfile: LinkedInProfile | null;
  resumeProfile: ResumeProfile;
  theme: ThemeMode;
}): string {
  const payload: PortfolioBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    githubUsername: sanitizeGitHubUsername(state.githubUsername),
    pinnedRepos: sanitizePinnedRepoList(state.pinnedRepos),
    leetcodeUsername: sanitizeLeetCodeUsername(state.leetcodeUsername),
    linkedinProfile: state.linkedinProfile,
    resumeProfile: state.resumeProfile,
    theme: state.theme,
  };
  return JSON.stringify(payload, null, 2);
}

export function parsePortfolioBackupJson(rawText: string): Partial<PortfolioBackupPayload> | null {
  try {
    if (!rawText || rawText.length > 250_000) return null;
    const data = JSON.parse(rawText) as Record<string, unknown>;
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;

    const out: Partial<PortfolioBackupPayload> = {};

    if (typeof data.githubUsername === 'string') {
      const gh = sanitizeGitHubUsername(data.githubUsername);
      if (gh) out.githubUsername = gh;
    }

    if (Array.isArray(data.pinnedRepos)) {
      out.pinnedRepos = sanitizePinnedRepoList(data.pinnedRepos);
    }

    if (typeof data.leetcodeUsername === 'string') {
      out.leetcodeUsername = sanitizeLeetCodeUsername(data.leetcodeUsername);
    }

    if (data.theme === 'dark' || data.theme === 'light') {
      out.theme = data.theme;
    }

    if (data.linkedinProfile && typeof data.linkedinProfile === 'object') {
      const li = data.linkedinProfile as Record<string, unknown>;
      const parsedUrl = typeof li.profileUrl === 'string' ? sanitizeLinkedInUrl(li.profileUrl) : null;
      const skills = Array.isArray(li.skills)
        ? parseLinkedInSkillsText(li.skills.filter((s): s is string => typeof s === 'string').join(', '))
        : [];
      out.linkedinProfile = {
        profileUrl: parsedUrl?.url || '',
        handle: parsedUrl?.handle || '',
        fullName: typeof li.fullName === 'string' ? li.fullName.trim().slice(0, 80) : '',
        headline: typeof li.headline === 'string' ? li.headline.trim().slice(0, 120) : '',
        company: typeof li.company === 'string' ? li.company.trim().slice(0, 80) : '',
        location: typeof li.location === 'string' ? li.location.trim().slice(0, 80) : '',
        about: typeof li.about === 'string' ? li.about.trim().slice(0, 400) : '',
        skills,
        updatedAt: Date.now(),
      };
    } else if (data.linkedinProfile === null) {
      out.linkedinProfile = null;
    }

    if (data.resumeProfile && typeof data.resumeProfile === 'object') {
      const r = data.resumeProfile as Record<string, unknown>;
      const experiences = Array.isArray(r.experiences)
        ? r.experiences
            .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
            .slice(0, 6)
            .map((e) => ({
              role: typeof e.role === 'string' ? e.role.trim().slice(0, 64) : 'Engineering Role',
              org: typeof e.org === 'string' ? e.org.trim().slice(0, 64) : 'Organization',
              period: typeof e.period === 'string' ? e.period.trim().slice(0, 32) : '',
              impact: typeof e.impact === 'string' ? e.impact.trim().slice(0, 180) : '',
            }))
        : [];

      const achievements = Array.isArray(r.achievements)
        ? r.achievements.filter((a): a is string => typeof a === 'string').slice(0, 6).map((s) => s.trim().slice(0, 110)).filter(Boolean)
        : [];

      const coursework = Array.isArray(r.coursework)
        ? r.coursework.filter((c): c is string => typeof c === 'string').slice(0, 10).map((s) => s.trim().slice(0, 60)).filter(Boolean)
        : [];

      out.resumeProfile = {
        fullName: typeof r.fullName === 'string' ? r.fullName.trim().slice(0, 80) : '',
        headline: typeof r.headline === 'string' ? r.headline.trim().slice(0, 120) : '',
        email: typeof r.email === 'string' ? sanitizeEmail(r.email) : '',
        location: typeof r.location === 'string' ? r.location.trim().slice(0, 80) : '',
        university: typeof r.university === 'string' ? r.university.trim().slice(0, 100) : '',
        degree: typeof r.degree === 'string' ? r.degree.trim().slice(0, 80) : '',
        graduationYear: typeof r.graduationYear === 'string' ? r.graduationYear.trim().slice(0, 16) : '',
        gpa: typeof r.gpa === 'string' ? r.gpa.trim().slice(0, 32) : '',
        about: typeof r.about === 'string' ? r.about.trim().slice(0, 520) : '',
        experiences,
        achievements,
        coursework,
        resumeUrl: typeof r.resumeUrl === 'string' ? sanitizeWebUrl(r.resumeUrl) : '',
        updatedAt: Date.now(),
      };
    }

    const hasAnyKey = Object.keys(out).length > 0;
    return hasAnyKey ? out : null;
  } catch {
    return null;
  }
}
