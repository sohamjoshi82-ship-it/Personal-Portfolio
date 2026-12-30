import { LeetCodeProfile } from '../types/portfolio';

const LC_CACHE_PREFIX = 'atelier_lc_cache_v1_';
const LC_CACHE_TTL_MS = 10 * 60 * 1000;

export function sanitizeLeetCodeUsername(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^@+/, '')
    .replace(/^https?:\/\/(www\.)?leetcode\.com\/(u\/)?/i, '')
    .split(/[/?#]/)[0]
    .replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned.slice(0, 32);
}

function readCache(username: string): LeetCodeProfile | null {
  try {
    const raw = localStorage.getItem(`${LC_CACHE_PREFIX}${username.toLowerCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LeetCodeProfile;
    if (!parsed || typeof parsed.fetchedAt !== 'number' || typeof parsed.totalSolved !== 'number') {
      return null;
    }
    if (Date.now() - parsed.fetchedAt > LC_CACHE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(username: string, data: LeetCodeProfile): void {
  try {
    localStorage.setItem(`${LC_CACHE_PREFIX}${username.toLowerCase()}`, JSON.stringify(data));
  } catch {
    // ignore storage quota failures
  }
}

export interface LeetCodeFetchResult {
  profile: LeetCodeProfile | null;
  fromCache: boolean;
  errorMessage: string | null;
}

export async function fetchLeetCodeProfile(
  rawUsername: string,
  options: { forceRefresh?: boolean } = {},
): Promise<LeetCodeFetchResult> {
  const username = sanitizeLeetCodeUsername(rawUsername);
  if (!username) {
    return {
      profile: null,
      fromCache: false,
      errorMessage: 'Enter a valid LeetCode username.',
    };
  }

  if (!options.forceRefresh) {
    const cached = readCache(username);
    if (cached) {
      return { profile: cached, fromCache: true, errorMessage: null };
    }
  }

  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 9000);
    const res = await fetch(`/api/leetcode/${encodeURIComponent(username)}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    window.clearTimeout(timeoutId);

    const payload = (await res.json().catch(() => null)) as
      | (LeetCodeProfile & { error?: string })
      | null;

    if (!res.ok) {
      return {
        profile: null,
        fromCache: false,
        errorMessage:
          payload?.error ||
          (res.status === 404
            ? `LeetCode user "${username}" was not found.`
            : 'Could not sync LeetCode profile right now.'),
      };
    }

    if (!payload || typeof payload.totalSolved !== 'number') {
      return {
        profile: null,
        fromCache: false,
        errorMessage: 'Unexpected response from LeetCode sync.',
      };
    }

    writeCache(username, payload);
    return { profile: payload, fromCache: false, errorMessage: null };
  } catch {
    return {
      profile: null,
      fromCache: false,
      errorMessage: 'Could not reach LeetCode sync right now.',
    };
  }
}
