import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  RefreshCw,
  Upload,
  Trash2,
  ArrowUpRight,
  Check,
  Share2,
  Eye,
} from 'lucide-react';
import {
  LeetCodeProfile,
  LinkedInProfile,
  PortfolioProfile,
  ResumeProfile,
} from '../types/portfolio';
import { formatCompactNumber } from '../utils/github';
import {
  parseLinkedInExportJson,
  parseLinkedInSkillsText,
  sanitizeLinkedInUrl,
} from '../utils/linkedin';

import {
  formatExperienceLines,
  parseExperienceLines,
  parseListLines,
  sanitizeEmail,
  sanitizeWebUrl,
} from '../utils/resumeStorage';

export type SyncTab = 'github' | 'leetcode' | 'linkedin' | 'resume';

interface ProfileSyncPanelProps {
  open: boolean;
  onClose: () => void;
  githubUsername: string;
  githubProfile: PortfolioProfile;
  githubSkillCount: number;
  isLoadingGithub: boolean;
  githubError: string | null;
  onSyncGithub: (username: string) => void;
  leetcodeUsername: string;
  leetcodeProfile: LeetCodeProfile | null;
  isLoadingLeetcode: boolean;
  leetcodeError: string | null;
  onSyncLeetcode: (username: string) => void;
  onClearLeetcode: () => void;
  linkedinProfile: LinkedInProfile | null;
  onSaveLinkedin: (profile: LinkedInProfile) => void;
  onClearLinkedin: () => void;
  resumeProfile: ResumeProfile;
  onSaveResume: (profile: ResumeProfile) => void;
  onResetResume: () => void;
  onOpenShareModal: () => void;
  onEnterVisitorPreview: () => void;
  initialTab?: SyncTab;
  tabRequestNonce?: number;
}

export const ProfileSyncPanel: React.FC<ProfileSyncPanelProps> = ({
  open,
  onClose,
  githubUsername,
  githubProfile,
  githubSkillCount,
  isLoadingGithub,
  githubError,
  onSyncGithub,
  leetcodeUsername,
  leetcodeProfile,
  isLoadingLeetcode,
  leetcodeError,
  onSyncLeetcode,
  onClearLeetcode,
  linkedinProfile,
  onSaveLinkedin,
  onClearLinkedin,
  resumeProfile,
  onSaveResume,
  onResetResume,
  onOpenShareModal,
  onEnterVisitorPreview,
  initialTab = 'leetcode',
  tabRequestNonce = 0,
}) => {
  const [activeTab, setActiveTab] = useState<SyncTab>(initialTab);
  useEffect(() => {
    if (tabRequestNonce > 0) {
      setActiveTab(initialTab);
    }
  }, [initialTab, tabRequestNonce]);
  const [ghInput, setGhInput] = useState(githubUsername);
  const [lcInput, setLcInput] = useState(leetcodeUsername);

  const [liUrl, setLiUrl] = useState(linkedinProfile?.profileUrl || '');
  const [liName, setLiName] = useState(linkedinProfile?.fullName || '');
  const [liHeadline, setLiHeadline] = useState(linkedinProfile?.headline || '');
  const [liCompany, setLiCompany] = useState(linkedinProfile?.company || '');
  const [liLocation, setLiLocation] = useState(linkedinProfile?.location || '');
  const [liSkillsText, setLiSkillsText] = useState(linkedinProfile?.skills.join(', ') || '');
  const [liError, setLiError] = useState<string | null>(null);
  const [liSavedToast, setLiSavedToast] = useState(false);

  const [resName, setResName] = useState(resumeProfile.fullName);
  const [resHeadline, setResHeadline] = useState(resumeProfile.headline);
  const [resUni, setResUni] = useState(resumeProfile.university);
  const [resDeg, setResDeg] = useState(resumeProfile.degree);
  const [resGrad, setResGrad] = useState(resumeProfile.graduationYear);
  const [resGpa, setResGpa] = useState(resumeProfile.gpa);
  const [resEmail, setResEmail] = useState(resumeProfile.email);
  const [resLocation, setResLocation] = useState(resumeProfile.location);
  const [resUrl, setResUrl] = useState(resumeProfile.resumeUrl);
  const [resAbout, setResAbout] = useState(resumeProfile.about);
  const [resExpText, setResExpText] = useState(formatExperienceLines(resumeProfile.experiences));
  const [resAchText, setResAchText] = useState(resumeProfile.achievements.join('\n'));
  const [resCourseText, setResCourseText] = useState(resumeProfile.coursework.join(', '));
  const [resError, setResError] = useState<string | null>(null);
  const [resSavedToast, setResSavedToast] = useState(false);

  const jsonFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setGhInput(githubUsername);
  }, [githubUsername]);

  useEffect(() => {
    setLcInput(leetcodeUsername);
  }, [leetcodeUsername]);

  useEffect(() => {
    if (linkedinProfile) {
      setLiUrl(linkedinProfile.profileUrl);
      setLiName(linkedinProfile.fullName);
      setLiHeadline(linkedinProfile.headline);
      setLiCompany(linkedinProfile.company);
      setLiLocation(linkedinProfile.location);
      setLiSkillsText(linkedinProfile.skills.join(', '));
    }
  }, [linkedinProfile]);

  useEffect(() => {
    setResName(resumeProfile.fullName);
    setResHeadline(resumeProfile.headline);
    setResUni(resumeProfile.university);
    setResDeg(resumeProfile.degree);
    setResGrad(resumeProfile.graduationYear);
    setResGpa(resumeProfile.gpa);
    setResEmail(resumeProfile.email);
    setResLocation(resumeProfile.location);
    setResUrl(resumeProfile.resumeUrl);
    setResAbout(resumeProfile.about);
    setResExpText(formatExperienceLines(resumeProfile.experiences));
    setResAchText(resumeProfile.achievements.join('\n'));
    setResCourseText(resumeProfile.coursework.join(', '));
  }, [resumeProfile]);

  if (!open) return null;

  const handleResumeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setResError(null);
    const trimmedUrl = resUrl.trim();
    const safeUrl = trimmedUrl ? sanitizeWebUrl(trimmedUrl) : '';
    if (trimmedUrl && !safeUrl) {
      setResError('Enter a valid https:// URL for your Resume PDF or portfolio doc.');
      return;
    }
    const trimmedEmail = resEmail.trim();
    const safeEmail = trimmedEmail ? sanitizeEmail(trimmedEmail) : '';
    if (trimmedEmail && !safeEmail) {
      setResError('Enter a valid email address or leave it blank.');
      return;
    }

    onSaveResume({
      fullName: resName.trim().slice(0, 80) || githubProfile.name,
      headline: resHeadline.trim().slice(0, 120),
      university: resUni.trim().slice(0, 100),
      degree: resDeg.trim().slice(0, 80),
      graduationYear: resGrad.trim().slice(0, 16),
      gpa: resGpa.trim().slice(0, 32),
      email: safeEmail,
      location: resLocation.trim().slice(0, 80),
      resumeUrl: safeUrl,
      about: resAbout.trim().slice(0, 520),
      experiences: parseExperienceLines(resExpText),
      achievements: parseListLines(resAchText, 6),
      coursework: parseListLines(resCourseText, 10),
      updatedAt: Date.now(),
    });
    setResSavedToast(true);
    window.setTimeout(() => setResSavedToast(false), 2000);
  };

  const handleLinkedinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLiError(null);
    const trimmedUrl = liUrl.trim();
    let normalizedUrl = '';
    let handle = '';

    if (trimmedUrl) {
      const parsed = sanitizeLinkedInUrl(trimmedUrl);
      if (!parsed) {
        setLiError('Enter a valid LinkedIn URL (linkedin.com/in/your-handle) or handle.');
        return;
      }
      normalizedUrl = parsed.url;
      handle = parsed.handle;
    }

    const skills = parseLinkedInSkillsText(liSkillsText);
    if (!normalizedUrl && !liName.trim() && skills.length === 0) {
      setLiError('Add your LinkedIn profile URL or at least one skill to sync.');
      return;
    }

    onSaveLinkedin({
      profileUrl: normalizedUrl,
      handle,
      fullName: liName.trim().slice(0, 80),
      headline: liHeadline.trim().slice(0, 120),
      company: liCompany.trim().slice(0, 80),
      location: liLocation.trim().slice(0, 80),
      about: linkedinProfile?.about || '',
      skills,
      updatedAt: Date.now(),
    });
    setLiSavedToast(true);
    window.setTimeout(() => setLiSavedToast(false), 2000);
  };

  const handleJsonUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLiError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = typeof reader.result === 'string' ? parseLinkedInExportJson(reader.result) : null;
      if (!parsed) {
        setLiError('Could not read JSON file. Provide a valid LinkedIn profile JSON export.');
        return;
      }
      if (parsed.profileUrl) setLiUrl(parsed.profileUrl);
      if (parsed.fullName) setLiName(parsed.fullName);
      if (parsed.headline) setLiHeadline(parsed.headline);
      if (parsed.company) setLiCompany(parsed.company);
      if (parsed.location) setLiLocation(parsed.location);
      if (parsed.skills && parsed.skills.length > 0) {
        setLiSkillsText(parsed.skills.join(', '));
      }
    };
    reader.readAsText(file);
  };

  const tabClass = (tab: SyncTab) =>
    `flex-1 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#e09a48] ${
      activeTab === tab
        ? 'bg-white text-zinc-950 shadow-sm dark:bg-slate-950 dark:text-white'
        : 'text-zinc-700 hover:text-zinc-950 dark:text-slate-300 dark:hover:text-white'
    }`;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Sync developer profiles"
      className="no-print fixed top-24 left-4 z-30 w-[min(390px,92vw)] rounded-xl border border-slate-300/90 bg-[#f6f3ee]/98 p-4 shadow-2xl dark:border-slate-700/85 dark:bg-[#111824]/98 sm:top-28 sm:left-7"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-white">
            Sync Profiles
          </h2>
          <p className="mt-0.5 text-xs text-zinc-600 dark:text-slate-400">
            Pulls real projects & 3D skill dials from your accounts
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="font-mono-tabular text-[10px] text-zinc-400 dark:text-slate-500">
            ESC
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sync panel"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-200 hover:text-zinc-950 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-3 flex items-center gap-1 rounded-lg bg-zinc-200/75 p-1 dark:bg-slate-800/85">
        <button type="button" onClick={() => setActiveTab('github')} className={tabClass('github')}>
          GitHub
        </button>
        <button type="button" onClick={() => setActiveTab('leetcode')} className={tabClass('leetcode')}>
          LeetCode{leetcodeProfile ? ' · ✓' : ''}
        </button>
        <button type="button" onClick={() => setActiveTab('linkedin')} className={tabClass('linkedin')}>
          LinkedIn{linkedinProfile ? ' · ✓' : ''}
        </button>
        <button type="button" onClick={() => setActiveTab('resume')} className={tabClass('resume')}>
          Resume
        </button>
      </div>

      {/* GitHub Tab */}
      {activeTab === 'github' && (
        <div className="mt-3.5 space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSyncGithub(ghInput);
            }}
            className="flex items-center gap-2"
          >
            <label htmlFor="panel-gh-input" className="sr-only">
              GitHub username
            </label>
            <input
              id="panel-gh-input"
              type="text"
              value={ghInput}
              onChange={(e) => setGhInput(e.target.value)}
              placeholder="e.g. mrdoob or github.com/username"
              autoComplete="off"
              className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            <button
              type="submit"
              disabled={isLoadingGithub}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-700 disabled:opacity-60 dark:bg-[#e09a48] dark:text-[#0d1117] dark:hover:bg-[#ebb16a]"
            >
              <RefreshCw className={`h-3 w-3 ${isLoadingGithub ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{isLoadingGithub ? 'Syncing' : 'Sync'}</span>
            </button>
          </form>

          {githubError && (
            <p className="text-xs text-amber-700 dark:text-amber-400">{githubError}</p>
          )}

          <div className="rounded-lg border border-zinc-200/90 bg-white/75 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/75">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-zinc-900 dark:text-white">
                @{githubProfile.username}
              </span>
              <a
                href={githubProfile.htmlUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 text-zinc-600 hover:text-zinc-950 dark:text-slate-400 dark:hover:text-white"
              >
                <span>Open</span>
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
            <p className="font-mono-tabular mt-1.5 text-zinc-600 dark:text-slate-400">
              {githubProfile.publicRepos} repos · {githubProfile.followers} followers · {githubSkillCount} skills mapped to 3D
            </p>
            <p className="mt-1.5 leading-relaxed text-zinc-600 dark:text-slate-400">
              Languages and repository topics automatically populate the 3D skill dials when you open Skills.
            </p>
          </div>
        </div>
      )}

      {/* LeetCode Tab */}
      {activeTab === 'leetcode' && (
        <div className="mt-3.5 space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSyncLeetcode(lcInput);
            }}
            className="flex items-center gap-2"
          >
            <label htmlFor="panel-lc-input" className="sr-only">
              LeetCode username
            </label>
            <input
              id="panel-lc-input"
              type="text"
              value={lcInput}
              onChange={(e) => setLcInput(e.target.value)}
              placeholder="LeetCode username or profile URL"
              autoComplete="off"
              className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            <button
              type="submit"
              disabled={isLoadingLeetcode}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-700 disabled:opacity-60 dark:bg-[#e09a48] dark:text-[#0d1117] dark:hover:bg-[#ebb16a]"
            >
              <RefreshCw className={`h-3 w-3 ${isLoadingLeetcode ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{isLoadingLeetcode ? 'Syncing' : 'Sync'}</span>
            </button>
          </form>

          {leetcodeError && (
            <p className="text-xs text-amber-700 dark:text-amber-400">{leetcodeError}</p>
          )}

          {leetcodeProfile ? (
            <div className="rounded-lg border border-zinc-200/90 bg-white/75 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/75">
              <div className="flex items-center justify-between gap-2">
                <a
                  href={leetcodeProfile.profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-zinc-900 hover:underline dark:text-white"
                >
                  <span>@{leetcodeProfile.username}</span>
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    onClearLeetcode();
                    setLcInput('');
                  }}
                  aria-label="Disconnect LeetCode"
                  className="inline-flex items-center gap-1 text-zinc-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </div>

              <div className="font-mono-tabular mt-2.5 grid grid-cols-4 gap-2 text-center">
                <div className="rounded bg-zinc-100 py-1.5 dark:bg-slate-800/80">
                  <div className="text-sm font-semibold text-zinc-950 dark:text-white">
                    {leetcodeProfile.totalSolved}
                  </div>
                  <div className="text-[10px] text-zinc-500 dark:text-slate-400">Solved</div>
                </div>
                <div className="rounded bg-emerald-50 py-1.5 dark:bg-emerald-950/40">
                  <div className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                    {leetcodeProfile.easySolved}
                  </div>
                  <div className="text-[10px] text-emerald-600/90 dark:text-emerald-400">Easy</div>
                </div>
                <div className="rounded bg-amber-50 py-1.5 dark:bg-amber-950/40">
                  <div className="text-sm font-semibold text-amber-700 dark:text-amber-300">
                    {leetcodeProfile.mediumSolved}
                  </div>
                  <div className="text-[10px] text-amber-600/90 dark:text-amber-400">Med</div>
                </div>
                <div className="rounded bg-rose-50 py-1.5 dark:bg-rose-950/40">
                  <div className="text-sm font-semibold text-rose-700 dark:text-rose-300">
                    {leetcodeProfile.hardSolved}
                  </div>
                  <div className="text-[10px] text-rose-600/90 dark:text-rose-400">Hard</div>
                </div>
              </div>

              <p className="font-mono-tabular mt-2 text-zinc-600 dark:text-slate-400">
                {[
                  leetcodeProfile.contestRating
                    ? `Rating ${Math.round(leetcodeProfile.contestRating)}`
                    : null,
                  leetcodeProfile.ranking
                    ? `Rank #${formatCompactNumber(leetcodeProfile.ranking)}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Public stats synced live'}
              </p>

              {leetcodeProfile.topTags.length > 0 && (
                <p className="mt-1.5 text-zinc-600 dark:text-slate-400">
                  Top tags:{' '}
                  {leetcodeProfile.topTags
                    .slice(0, 4)
                    .map((t) => `${t.tagName} (${t.problemsSolved})`)
                    .join(' · ')}
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-slate-400">
              Syncs live solved counts, contest rating, and strongest DSA topic tags directly into your header and 3D skill dials.
            </p>
          )}
        </div>
      )}

      {/* LinkedIn Tab */}
      {activeTab === 'linkedin' && (
        <form onSubmit={handleLinkedinSubmit} className="mt-3.5 space-y-2.5">
          <p className="text-[11px] leading-relaxed text-zinc-600 dark:text-slate-400">
            LinkedIn limits automatic public scraping. Paste your profile details or import a JSON export to sync into your header and 3D skill dials.
          </p>

          <div className="flex items-center justify-between gap-2">
            <input
              ref={jsonFileRef}
              type="file"
              accept="application/json,.json"
              onChange={handleJsonUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => jsonFileRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Upload className="h-3 w-3" aria-hidden="true" />
              <span>Import JSON</span>
            </button>
            {linkedinProfile && (
              <button
                type="button"
                onClick={() => {
                  onClearLinkedin();
                  setLiUrl('');
                  setLiName('');
                  setLiHeadline('');
                  setLiCompany('');
                  setLiLocation('');
                  setLiSkillsText('');
                }}
                className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>

          <input
            type="text"
            value={liUrl}
            onChange={(e) => setLiUrl(e.target.value)}
            placeholder="linkedin.com/in/your-handle"
            aria-label="LinkedIn profile URL"
            className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={liName}
              onChange={(e) => setLiName(e.target.value)}
              placeholder="Full name"
              aria-label="LinkedIn full name"
              className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            <input
              type="text"
              value={liCompany}
              onChange={(e) => setLiCompany(e.target.value)}
              placeholder="College / Company"
              aria-label="College or company"
              className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <input
            type="text"
            value={liHeadline}
            onChange={(e) => setLiHeadline(e.target.value)}
            placeholder="Headline (e.g. CSE Student · Full-Stack & Systems)"
            aria-label="LinkedIn headline"
            className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
          />

          <textarea
            rows={2}
            value={liSkillsText}
            onChange={(e) => setLiSkillsText(e.target.value)}
            placeholder="Skills (comma separated, e.g. System Design, Docker, AWS)"
            aria-label="LinkedIn skills"
            className="w-full resize-none rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
          />

          {liError && <p className="text-xs text-amber-700 dark:text-amber-400">{liError}</p>}

          <div className="flex items-center justify-between pt-0.5">
            {linkedinProfile?.profileUrl ? (
              <a
                href={linkedinProfile.profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 text-xs text-zinc-600 hover:text-zinc-950 dark:text-slate-400 dark:hover:text-white"
              >
                <span>Open profile</span>
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </a>
            ) : (
              <span />
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-[#e09a48] dark:text-[#0d1117] dark:hover:bg-[#ebb16a]"
            >
              {liSavedToast ? (
                <>
                  <Check className="h-3 w-3" aria-hidden="true" />
                  <span>Saved</span>
                </>
              ) : (
                <span>Save LinkedIn</span>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Resume & About Tab */}
      {activeTab === 'resume' && (
        <form
          onSubmit={handleResumeSubmit}
          className="mt-3.5 max-h-[54vh] space-y-2.5 overflow-y-auto pr-1"
        >
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={resName}
              onChange={(e) => setResName(e.target.value)}
              placeholder="Full name"
              aria-label="Resume full name"
              className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <input
              type="text"
              value={resLocation}
              onChange={(e) => setResLocation(e.target.value)}
              placeholder="City / Location"
              aria-label="Location"
              className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <input
            type="text"
            value={resHeadline}
            onChange={(e) => setResHeadline(e.target.value)}
            placeholder="Headline (e.g. B.Tech CSE · Systems & Graphics)"
            aria-label="Resume headline"
            className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />

          <input
            type="text"
            value={resUni}
            onChange={(e) => setResUni(e.target.value)}
            placeholder="University / College"
            aria-label="University"
            className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />

          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              value={resDeg}
              onChange={(e) => setResDeg(e.target.value)}
              placeholder="Degree"
              aria-label="Degree"
              className="col-span-1 w-full rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-xs text-zinc-900 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <input
              type="text"
              value={resGrad}
              onChange={(e) => setResGrad(e.target.value)}
              placeholder="Grad Year"
              aria-label="Graduation year"
              className="w-full rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-xs text-zinc-900 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <input
              type="text"
              value={resGpa}
              onChange={(e) => setResGpa(e.target.value)}
              placeholder="GPA"
              aria-label="GPA"
              className="w-full rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-xs text-zinc-900 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="url"
              value={resUrl}
              onChange={(e) => setResUrl(e.target.value)}
              placeholder="Resume PDF URL (https://...)"
              aria-label="Resume PDF URL"
              className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <input
              type="email"
              value={resEmail}
              onChange={(e) => setResEmail(e.target.value)}
              placeholder="Contact email"
              aria-label="Contact email"
              className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <textarea
            rows={2}
            value={resAbout}
            onChange={(e) => setResAbout(e.target.value)}
            placeholder="About / bio summary"
            aria-label="About summary"
            className="w-full resize-none rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />

          <textarea
            rows={2}
            value={resExpText}
            onChange={(e) => setResExpText(e.target.value)}
            placeholder="Experience (one per line): Role | Org | Period | Impact"
            aria-label="Experience lines"
            className="w-full resize-none rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />

          <textarea
            rows={2}
            value={resAchText}
            onChange={(e) => setResAchText(e.target.value)}
            placeholder="Highlights / achievements (one per line)"
            aria-label="Achievements"
            className="w-full resize-none rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />

          <input
            type="text"
            value={resCourseText}
            onChange={(e) => setResCourseText(e.target.value)}
            placeholder="Coursework (comma separated)"
            aria-label="Core coursework"
            className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />

          {resError && <p className="text-xs text-amber-700 dark:text-amber-400">{resError}</p>}

          <div className="flex items-center justify-between pt-0.5">
            <button
              type="button"
              onClick={onResetResume}
              className="text-xs text-zinc-500 hover:text-zinc-900 dark:text-slate-400 dark:hover:text-white"
            >
              Reset defaults
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-[#e09a48] dark:text-[#0d1117] dark:hover:bg-[#ebb16a]"
            >
              {resSavedToast ? (
                <>
                  <Check className="h-3 w-3" aria-hidden="true" />
                  <span>Saved</span>
                </>
              ) : (
                <span>Save Resume</span>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Lock & Share Recruiter View Bar */}
      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-zinc-200/80 pt-3 dark:border-slate-800">
        <button
          type="button"
          onClick={onEnterVisitorPreview}
          className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Visitor Preview</span>
        </button>

        <button
          type="button"
          onClick={onOpenShareModal}
          className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-[#e09a48] dark:text-[#0d1117] dark:hover:bg-[#ebb16a]"
        >
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Share QR / Backup</span>
        </button>
      </div>
    </div>
  );
};
