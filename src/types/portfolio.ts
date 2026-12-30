export type ThemeMode = 'dark' | 'light';

export type RepoSortMode = 'stars' | 'updated';

export type CameraPreset =
  | 'overview'
  | 'skills'
  | 'projects'
  | 'focus-project'
  | 'focus-skill'
  | 'focus-station';

export type WorkstationKind = 'resume' | 'terminal';

export type SkillSource = 'github' | 'leetcode' | 'linkedin' | 'default';

export interface PortfolioProfile {
  username: string;
  name: string;
  bio: string;
  location: string;
  company: string;
  publicRepos: number;
  followers: number;
  htmlUrl: string;
  avatarUrl: string;
  isLive: boolean;
}

export interface PortfolioProject {
  id: string;
  name: string;
  displayName: string;
  description: string;
  language: string;
  languageColor: string;
  stars: number;
  forks: number;
  updatedAt: string;
  htmlUrl: string;
  homepage: string | null;
  topics: string[];
  accentColor: string;
}

export interface RepoReadmePreview {
  excerpt: string;
  highlights: string[];
  languages: Array<{ name: string; pct: number }>;
  foundReadme: boolean;
}

export interface SkillMetricItem {
  label: string;
  value: string;
}

export interface SkillItem {
  id: string;
  name: string;
  shortLabel: string;
  category: string;
  years: string; // concise sub-label displayed on the 3D dial (e.g., "14 repos", "420 solved")
  summary: string;
  tools: string[];
  color: string;
  source?: SkillSource;
  sourceUrl?: string;
  breakdown?: SkillMetricItem[];
}

export interface LeetCodeTagStat {
  tagName: string;
  tagSlug: string;
  problemsSolved: number;
}

export interface LeetCodeProfile {
  username: string;
  realName: string;
  avatarUrl: string;
  aboutMe: string;
  ranking: number | null;
  reputation: number;
  totalSolved: number;
  easySolved: number;
  mediumSolved: number;
  hardSolved: number;
  contestRating: number | null;
  contestAttended: number;
  contestTopPercentage: number | null;
  topTags: LeetCodeTagStat[];
  profileUrl: string;
  fetchedAt: number;
}

export interface LinkedInProfile {
  profileUrl: string;
  handle: string;
  fullName: string;
  headline: string;
  company: string;
  location: string;
  about: string;
  skills: string[];
  updatedAt: number;
}

export interface ResumeExperience {
  role: string;
  org: string;
  period: string;
  impact: string;
}

export interface ResumeProfile {
  fullName: string;
  headline: string;
  email: string;
  location: string;
  university: string;
  degree: string;
  graduationYear: string;
  gpa: string;
  about: string;
  experiences: ResumeExperience[];
  achievements: string[];
  coursework: string[];
  resumeUrl: string;
  updatedAt: number;
}

export type SelectedItem =
  | { type: 'project'; data: PortfolioProject }
  | { type: 'skill'; data: SkillItem }
  | null;
