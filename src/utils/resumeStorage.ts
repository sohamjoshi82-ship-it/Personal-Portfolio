import { ResumeExperience, ResumeProfile } from '../types/portfolio';
import { DEFAULT_RESUME_PROFILE } from '../data/fallbackPortfolio';

const RESUME_STORAGE_KEY = 'atelier_3d_resume_profile_v1';

export function sanitizeWebUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const withProto = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : trimmed.includes('.') && !/^[a-zA-Z0-9+.-]+:/.test(trimmed)
      ? `https://${trimmed}`
      : '';
  if (!withProto) return '';
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function sanitizeEmail(raw: string): string {
  const cleaned = raw.trim().slice(0, 96);
  if (!cleaned) return '';
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned) ? cleaned : '';
}

export function parseExperienceLines(raw: string): ResumeExperience[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 6)
    .map((line) => {
      const parts = line.split('|').map((p) => p.trim());
      return {
        role: (parts[0] || 'Engineering Role').slice(0, 64),
        org: (parts[1] || 'Organization').slice(0, 64),
        period: (parts[2] || '').slice(0, 32),
        impact: (parts[3] || '').slice(0, 180),
      };
    });
}

export function formatExperienceLines(experiences: ResumeExperience[]): string {
  return experiences
    .map((exp) => [exp.role, exp.org, exp.period, exp.impact].filter(Boolean).join(' | '))
    .join('\n');
}

export function parseListLines(raw: string, maxItems = 8): string[] {
  return raw
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, maxItems)
    .map((item) => item.slice(0, 110));
}

export function loadSavedResumeProfile(): ResumeProfile {
  try {
    const raw = localStorage.getItem(RESUME_STORAGE_KEY);
    if (!raw) return DEFAULT_RESUME_PROFILE;
    const parsed = JSON.parse(raw) as Partial<ResumeProfile>;
    if (!parsed || typeof parsed !== 'object') return DEFAULT_RESUME_PROFILE;
    return {
      fullName: (parsed.fullName || DEFAULT_RESUME_PROFILE.fullName).slice(0, 80),
      headline: (parsed.headline ?? DEFAULT_RESUME_PROFILE.headline).slice(0, 120),
      email: sanitizeEmail(parsed.email || ''),
      location: (parsed.location ?? DEFAULT_RESUME_PROFILE.location).slice(0, 80),
      university: (parsed.university ?? DEFAULT_RESUME_PROFILE.university).slice(0, 100),
      degree: (parsed.degree ?? DEFAULT_RESUME_PROFILE.degree).slice(0, 80),
      graduationYear: (parsed.graduationYear ?? DEFAULT_RESUME_PROFILE.graduationYear).slice(0, 16),
      gpa: (parsed.gpa ?? DEFAULT_RESUME_PROFILE.gpa).slice(0, 32),
      about: (parsed.about ?? DEFAULT_RESUME_PROFILE.about).slice(0, 520),
      experiences: Array.isArray(parsed.experiences)
        ? parsed.experiences.slice(0, 6)
        : DEFAULT_RESUME_PROFILE.experiences,
      achievements: Array.isArray(parsed.achievements)
        ? parsed.achievements.slice(0, 6)
        : DEFAULT_RESUME_PROFILE.achievements,
      coursework: Array.isArray(parsed.coursework)
        ? parsed.coursework.slice(0, 10)
        : DEFAULT_RESUME_PROFILE.coursework,
      resumeUrl: sanitizeWebUrl(parsed.resumeUrl || ''),
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return DEFAULT_RESUME_PROFILE;
  }
}

export function saveResumeProfile(profile: ResumeProfile | null): void {
  try {
    if (!profile) {
      localStorage.removeItem(RESUME_STORAGE_KEY);
      return;
    }
    localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}
