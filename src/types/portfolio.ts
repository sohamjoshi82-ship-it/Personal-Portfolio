export type ThemeMode = 'dark' | 'light';

export type RepoSortMode = 'stars' | 'updated';

export type CameraPreset = 'overview' | 'skills' | 'projects' | 'focus-project' | 'focus-skill';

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

export interface SkillItem {
  id: string;
  name: string;
  shortLabel: string;
  category: string;
  years: string;
  summary: string;
  tools: string[];
  color: string;
}

export type SelectedItem =
  | { type: 'project'; data: PortfolioProject }
  | { type: 'skill'; data: SkillItem }
  | null;
