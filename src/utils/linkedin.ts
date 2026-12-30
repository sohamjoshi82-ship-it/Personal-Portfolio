import { LinkedInProfile } from '../types/portfolio';

export const LINKEDIN_STORAGE_KEY = 'atelier_3d_linkedin_profile';

/**
 * Validates and normalizes a LinkedIn profile URL or handle.
 * Rejects non-https and non-linkedin.com hosts to keep external links safe.
 */
export function sanitizeLinkedInUrl(raw: string): { url: string; handle: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Reject unexpected URI schemes like javascript: or data:
  if (trimmed.includes(':') && !/^https?:\/\//i.test(trimmed)) {
    return null;
  }

  // Bare handle (e.g. "arjun-mehta-cse")
  if (!trimmed.includes('/') && !trimmed.includes('.')) {
    if (!/^[a-zA-Z0-9-]{2,80}$/.test(trimmed)) return null;
    return { url: `https://www.linkedin.com/in/${trimmed}`, handle: trimmed };
  }

  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    const host = parsed.hostname.toLowerCase();
    if (host !== 'linkedin.com' && !host.endsWith('.linkedin.com')) {
      return null;
    }
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts[0]?.toLowerCase() === 'in' && parts[1]) {
      const handle = parts[1].replace(/[^a-zA-Z0-9-_%]/g, '').slice(0, 80);
      if (!handle) return null;
      return { url: `https://www.linkedin.com/in/${handle}`, handle };
    }
    return null;
  } catch {
    return null;
  }
}

export function parseLinkedInSkillsText(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[,\n·•|;]+/)) {
    const cleaned = part.trim().replace(/\s+/g, ' ').slice(0, 32);
    if (!cleaned || cleaned.length < 2) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= 16) break;
  }
  return out;
}

/**
 * Parses a simple LinkedIn JSON export / profile snapshot uploaded by the user.
 */
export function parseLinkedInExportJson(rawText: string): Partial<LinkedInProfile> | null {
  try {
    const data = JSON.parse(rawText) as Record<string, unknown>;
    if (!data || typeof data !== 'object') return null;

    const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
    const urlInfo = sanitizeLinkedInUrl(
      str(data.profileUrl) || str(data.url) || str(data.linkedinUrl),
    );
    const skillsRaw = Array.isArray(data.skills)
      ? data.skills
          .map((s) =>
            typeof s === 'string'
              ? s
              : s && typeof s === 'object' && 'name' in s
                ? String((s as { name: unknown }).name)
                : '',
          )
          .join(',')
      : str(data.skills);

    return {
      profileUrl: urlInfo?.url || '',
      handle: urlInfo?.handle || '',
      fullName: str(data.fullName) || str(data.name) || [str(data.firstName), str(data.lastName)].filter(Boolean).join(' '),
      headline: str(data.headline),
      company: str(data.company),
      location: str(data.location) || str(data.geoLocation),
      about: str(data.about) || str(data.summary),
      skills: parseLinkedInSkillsText(skillsRaw),
    };
  } catch {
    return null;
  }
}

export function loadSavedLinkedInProfile(): LinkedInProfile | null {
  try {
    const raw = localStorage.getItem(LINKEDIN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LinkedInProfile;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.profileUrl && !sanitizeLinkedInUrl(parsed.profileUrl)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveLinkedInProfile(profile: LinkedInProfile | null): void {
  try {
    if (!profile) {
      localStorage.removeItem(LINKEDIN_STORAGE_KEY);
    } else {
      localStorage.setItem(LINKEDIN_STORAGE_KEY, JSON.stringify(profile));
    }
  } catch {
    // ignore storage failures
  }
}
