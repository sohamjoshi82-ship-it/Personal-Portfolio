import { LinkedInProfile, ResumeProfile, ThemeMode } from '../types/portfolio';
import { sanitizeGitHubUsername } from './github';
import { sanitizeLeetCodeUsername } from './leetcode';
import { sanitizeLinkedInUrl } from './linkedin';
import { sanitizeWebUrl } from './resumeStorage';

export interface SharePortfolioState {
  githubUsername: string;
  leetcodeUsername?: string;
  linkedin?: LinkedInProfile | null;
  resume?: ResumeProfile | null;
  pinnedRepos?: string[];
  theme?: ThemeMode;
  visitorView?: boolean;
}

export interface ParsedShareParams {
  githubUsername?: string;
  leetcodeUsername?: string;
  linkedinPatch?: Partial<LinkedInProfile>;
  resumePatch?: Partial<ResumeProfile>;
  pinnedRepos?: string[];
  theme?: ThemeMode;
  visitorView: boolean;
  hasSharePayload: boolean;
}

export function buildPortfolioShareUrl(
  baseHref: string,
  state: SharePortfolioState,
): string {
  const url = new URL(baseHref);
  url.search = '';
  const params = url.searchParams;

  const gh = sanitizeGitHubUsername(state.githubUsername);
  if (gh) params.set('gh', gh);

  const lc = sanitizeLeetCodeUsername(state.leetcodeUsername || '');
  if (lc) params.set('lc', lc);

  if (state.linkedin?.profileUrl) {
    const parsedLi = sanitizeLinkedInUrl(state.linkedin.profileUrl);
    if (parsedLi) params.set('li', parsedLi.handle);
  }
  if (state.linkedin?.skills && state.linkedin.skills.length > 0) {
    params.set('liSkills', state.linkedin.skills.slice(0, 6).join(','));
  }

  const displayName =
    state.resume?.fullName?.trim() || state.linkedin?.fullName?.trim() || '';
  if (displayName) params.set('name', displayName.slice(0, 64));

  const headline =
    state.resume?.headline?.trim() || state.linkedin?.headline?.trim() || '';
  if (headline) params.set('headline', headline.slice(0, 100));

  if (state.resume?.university?.trim()) {
    params.set('uni', state.resume.university.trim().slice(0, 80));
  }
  if (state.resume?.degree?.trim()) {
    params.set('deg', state.resume.degree.trim().slice(0, 64));
  }
  if (state.resume?.graduationYear?.trim()) {
    params.set('grad', state.resume.graduationYear.trim().slice(0, 12));
  }
  if (state.resume?.gpa?.trim()) {
    params.set('gpa', state.resume.gpa.trim().slice(0, 24));
  }
  if (state.resume?.resumeUrl) {
    const safeResume = sanitizeWebUrl(state.resume.resumeUrl);
    if (safeResume) params.set('cv', safeResume);
  }
  if (state.pinnedRepos && state.pinnedRepos.length > 0) {
    const cleanPins = state.pinnedRepos
      .map((r) => r.trim().replace(/[^a-zA-Z0-9._-]/g, '').replace(/\.{2,}/g, '').slice(0, 80))
      .filter(Boolean)
      .slice(0, 6);
    if (cleanPins.length > 0) params.set('pins', cleanPins.join(','));
  }

  if (state.theme === 'light' || state.theme === 'dark') {
    params.set('theme', state.theme);
  }
  if (state.visitorView !== false) {
    params.set('view', 'visitor');
  }

  return url.toString();
}

export function parsePortfolioShareParams(search: string): ParsedShareParams {
  const params = new URLSearchParams(search);
  const rawGh = params.get('gh') || params.get('user') || '';
  const gh = sanitizeGitHubUsername(rawGh) || undefined;
  const lc = sanitizeLeetCodeUsername(params.get('lc') || '') || undefined;

  const rawLi = params.get('li') || '';
  const parsedLi = rawLi ? sanitizeLinkedInUrl(rawLi) : null;
  const rawLiSkills = (params.get('liSkills') || '')
    .split(',')
    .map((s) => s.trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 6);

  const name = params.get('name')?.trim().slice(0, 64);
  const headline = params.get('headline')?.trim().slice(0, 100);
  const uni = params.get('uni')?.trim().slice(0, 80);
  const deg = params.get('deg')?.trim().slice(0, 64);
  const grad = params.get('grad')?.trim().slice(0, 12);
  const gpa = params.get('gpa')?.trim().slice(0, 24);
  const cv = sanitizeWebUrl(params.get('cv') || '');

  const rawTheme = params.get('theme');
  const theme = rawTheme === 'light' || rawTheme === 'dark' ? rawTheme : undefined;
  const visitorView = params.get('view') === 'visitor';

  const linkedinPatch: Partial<LinkedInProfile> | undefined =
    parsedLi || rawLiSkills.length > 0 || name || headline
      ? {
          ...(parsedLi ? { profileUrl: parsedLi.url, handle: parsedLi.handle } : {}),
          ...(name ? { fullName: name } : {}),
          ...(headline ? { headline } : {}),
          ...(rawLiSkills.length > 0 ? { skills: rawLiSkills } : {}),
        }
      : undefined;

  const resumePatch: Partial<ResumeProfile> | undefined =
    name || headline || uni || deg || grad || gpa || cv
      ? {
          ...(name ? { fullName: name } : {}),
          ...(headline ? { headline } : {}),
          ...(uni ? { university: uni } : {}),
          ...(deg ? { degree: deg } : {}),
          ...(grad ? { graduationYear: grad } : {}),
          ...(gpa ? { gpa } : {}),
          ...(cv ? { resumeUrl: cv } : {}),
        }
      : undefined;

  const rawPins = (params.get('pins') || '')
    .split(',')
    .map((p) => p.trim().replace(/[^a-zA-Z0-9._-]/g, '').replace(/\.{2,}/g, '').slice(0, 80))
    .filter(Boolean)
    .slice(0, 6);

  const hasSharePayload = Boolean(
    gh || lc || parsedLi || linkedinPatch || resumePatch || rawPins.length > 0 || visitorView,
  );

  return {
    githubUsername: gh,
    leetcodeUsername: lc,
    linkedinPatch,
    resumePatch,
    pinnedRepos: rawPins.length > 0 ? rawPins : undefined,
    theme,
    visitorView,
    hasSharePayload,
  };
}
