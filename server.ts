import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const LEETCODE_GRAPHQL_URL = 'https://leetcode.com/graphql';
const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{1,32}$/;
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 100;

interface CachedEntry {
  expiresAt: number;
  payload: unknown;
}

const leetcodeCache = new Map<string, CachedEntry>();

const LEETCODE_QUERY = `
  query getPortfolioStats($username: String!) {
    matchedUser(username: $username) {
      username
      profile {
        realName
        userAvatar
        aboutMe
        ranking
        reputation
      }
      submitStatsGlobal {
        acSubmissionNum {
          difficulty
          count
        }
      }
      tagProblemCounts {
        advanced {
          tagName
          tagSlug
          problemsSolved
        }
        intermediate {
          tagName
          tagSlug
          problemsSolved
        }
        fundamental {
          tagName
          tagSlug
          problemsSolved
        }
      }
    }
    userContestRanking(username: $username) {
      rating
      attendedContestsCount
      topPercentage
    }
  }
`;

function setBoundedCache(key: string, payload: unknown): void {
  if (leetcodeCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = leetcodeCache.keys().next().value;
    if (oldestKey) leetcodeCache.delete(oldestKey);
  }
  leetcodeCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, payload });
}

function getSafeAvatarUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Real server-side proxy for public LeetCode GraphQL stats (avoids browser CORS)
  app.get('/api/leetcode/:username', async (req, res) => {
    const rawUsername = String(req.params.username ?? '').trim();
    if (!USERNAME_PATTERN.test(rawUsername)) {
      res.status(400).json({ error: 'Enter a valid LeetCode username (letters, numbers, _ or -).' });
      return;
    }

    const cacheKey = rawUsername.toLowerCase();
    const cached = leetcodeCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.payload);
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const upstream = await fetch(LEETCODE_GRAPHQL_URL, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Referer: 'https://leetcode.com/',
          'User-Agent': 'AtelierPortfolio/1.0',
        },
        body: JSON.stringify({
          query: LEETCODE_QUERY,
          variables: { username: rawUsername },
        }),
      });
      clearTimeout(timeoutId);

      if (upstream.status === 429) {
        res.status(429).json({ error: 'LeetCode rate limit reached. Try again in a moment.' });
        return;
      }

      if (!upstream.ok) {
        res.status(502).json({ error: 'LeetCode returned an unexpected response.' });
        return;
      }

      const json = (await upstream.json()) as {
        data?: {
          matchedUser?: {
            username?: string;
            profile?: {
              realName?: string;
              userAvatar?: string;
              aboutMe?: string;
              ranking?: number;
              reputation?: number;
            };
            submitStatsGlobal?: {
              acSubmissionNum?: Array<{ difficulty?: string; count?: number }>;
            };
            tagProblemCounts?: {
              advanced?: Array<{ tagName?: string; tagSlug?: string; problemsSolved?: number }>;
              intermediate?: Array<{ tagName?: string; tagSlug?: string; problemsSolved?: number }>;
              fundamental?: Array<{ tagName?: string; tagSlug?: string; problemsSolved?: number }>;
            };
          } | null;
          userContestRanking?: {
            rating?: number;
            attendedContestsCount?: number;
            topPercentage?: number;
          } | null;
        };
      };

      const user = json?.data?.matchedUser;
      if (!user || !user.username) {
        res.status(404).json({ error: `LeetCode user "${rawUsername}" was not found.` });
        return;
      }

      const acList = user.submitStatsGlobal?.acSubmissionNum ?? [];
      const countFor = (diff: string) => {
        const hit = acList.find((item) => item.difficulty === diff);
        return typeof hit?.count === 'number' && Number.isFinite(hit.count) ? hit.count : 0;
      };

      const rawTags = [
        ...(user.tagProblemCounts?.advanced ?? []),
        ...(user.tagProblemCounts?.intermediate ?? []),
        ...(user.tagProblemCounts?.fundamental ?? []),
      ];
      const tagMap = new Map<string, { tagName: string; tagSlug: string; problemsSolved: number }>();
      for (const tag of rawTags) {
        if (!tag?.tagName || !tag?.tagSlug) continue;
        const solved = typeof tag.problemsSolved === 'number' ? tag.problemsSolved : 0;
        if (solved <= 0) continue;
        const prev = tagMap.get(tag.tagSlug);
        if (!prev || solved > prev.problemsSolved) {
          tagMap.set(tag.tagSlug, {
            tagName: tag.tagName,
            tagSlug: tag.tagSlug,
            problemsSolved: solved,
          });
        }
      }
      const topTags = Array.from(tagMap.values())
        .sort((a, b) => b.problemsSolved - a.problemsSolved)
        .slice(0, 8);

      const contest = json?.data?.userContestRanking;
      const payload = {
        username: user.username,
        realName: user.profile?.realName?.trim() || user.username,
        avatarUrl: getSafeAvatarUrl(user.profile?.userAvatar),
        aboutMe: user.profile?.aboutMe?.trim() || '',
        ranking:
          typeof user.profile?.ranking === 'number' && user.profile.ranking > 0
            ? user.profile.ranking
            : null,
        reputation:
          typeof user.profile?.reputation === 'number' ? user.profile.reputation : 0,
        totalSolved: countFor('All'),
        easySolved: countFor('Easy'),
        mediumSolved: countFor('Medium'),
        hardSolved: countFor('Hard'),
        contestRating:
          typeof contest?.rating === 'number' && Number.isFinite(contest.rating)
            ? contest.rating
            : null,
        contestAttended:
          typeof contest?.attendedContestsCount === 'number'
            ? contest.attendedContestsCount
            : 0,
        contestTopPercentage:
          typeof contest?.topPercentage === 'number' ? contest.topPercentage : null,
        topTags,
        profileUrl: `https://leetcode.com/u/${encodeURIComponent(user.username)}/`,
        fetchedAt: Date.now(),
      };

      setBoundedCache(cacheKey, payload);
      res.json(payload);
    } catch {
      clearTimeout(timeoutId);
      res.status(504).json({ error: 'Could not reach LeetCode right now. Try again shortly.' });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output missing. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Atelier 3D Portfolio server listening on http://localhost:${PORT}`);
  });
}

void startServer();
