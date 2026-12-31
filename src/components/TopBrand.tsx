import React from 'react';
import {
  LeetCodeProfile,
  LinkedInProfile,
  PortfolioProfile,
  ResumeProfile,
} from '../types/portfolio';
import { formatCompactNumber } from '../utils/github';

interface TopBrandProps {
  profile: PortfolioProfile;
  totalStars: number;
  hoveredLabel: string | null;
  skillsOpen: boolean;
  leetcodeProfile: LeetCodeProfile | null;
  linkedinProfile: LinkedInProfile | null;
  resumeProfile: ResumeProfile;
  onOpenResume: () => void;
  showExitVisitorPreview?: boolean;
  onExitVisitorPreview?: () => void;
  showFirstVisitCue?: boolean;
  onDismissFirstVisitCue?: () => void;
  onStartTour?: () => void;
}

export const TopBrand: React.FC<TopBrandProps> = ({
  profile,
  totalStars,
  hoveredLabel,
  skillsOpen,
  leetcodeProfile,
  linkedinProfile,
  resumeProfile,
  onOpenResume,
  showExitVisitorPreview = false,
  onExitVisitorPreview,
  showFirstVisitCue = false,
  onDismissFirstVisitCue,
  onStartTour,
}) => {
  const displayName =
    resumeProfile.fullName?.trim() || linkedinProfile?.fullName || profile.name;
  const displayHeadline = resumeProfile.headline?.trim() || linkedinProfile?.headline;
  const sourceText = profile.isLive ? 'Live from GitHub' : 'Showcase preview';
  const metaParts: string[] = [];
  if (profile.publicRepos > 0) {
    metaParts.push(`${profile.publicRepos} repos`);
  }
  if (totalStars > 0) {
    metaParts.push(`${formatCompactNumber(totalStars)} stars`);
  }
  metaParts.push(sourceText);

  return (
    <header className="no-print pointer-events-none fixed top-5 left-5 right-5 z-10 flex items-start justify-between gap-4 sm:top-6 sm:left-7 sm:right-7">
      <div className="pointer-events-auto max-w-xl">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <a
            href={profile.htmlUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-display block text-xl font-semibold tracking-tight text-zinc-900 transition-colors hover:text-[#b47c38] dark:text-slate-100 dark:hover:text-[#e3b274] sm:text-2xl"
          >
            {displayName}
          </a>
          {showExitVisitorPreview && onExitVisitorPreview && (
            <button
              type="button"
              onClick={onExitVisitorPreview}
              className="font-mono-tabular text-[11px] text-[#b47c38] underline underline-offset-2 hover:text-zinc-950 dark:text-[#e09a48] dark:hover:text-white"
            >
              Exit visitor preview
            </button>
          )}
        </div>
        {displayHeadline && (
          <p className="mt-0.5 text-xs text-zinc-700 dark:text-slate-300">
            {displayHeadline}
          </p>
        )}
        <p className="font-mono-tabular mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-zinc-600 dark:text-slate-400">
          <span>{metaParts.join(' · ')}</span>
          {leetcodeProfile && (
            <>
              <span aria-hidden="true">·</span>
              <a
                href={leetcodeProfile.profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-zinc-400/70 underline-offset-2 transition-colors hover:text-zinc-950 dark:decoration-slate-600 dark:hover:text-white"
              >
                LeetCode {leetcodeProfile.totalSolved} solved
              </a>
            </>
          )}
          {linkedinProfile?.profileUrl && (
            <>
              <span aria-hidden="true">·</span>
              <a
                href={linkedinProfile.profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-zinc-400/70 underline-offset-2 transition-colors hover:text-zinc-950 dark:decoration-slate-600 dark:hover:text-white"
              >
                LinkedIn
              </a>
            </>
          )}
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={onOpenResume}
            className="underline decoration-zinc-400/70 underline-offset-2 transition-colors hover:text-zinc-950 dark:decoration-slate-600 dark:hover:text-white"
          >
            Resume &amp; About
          </button>
        </p>
      </div>

      <div className="pointer-events-auto hidden text-right text-xs text-zinc-600 dark:text-slate-400 sm:block">
        {hoveredLabel ? (
          <p className="font-medium text-zinc-900 dark:text-slate-100">{hoveredLabel}</p>
        ) : showFirstVisitCue && onStartTour && onDismissFirstVisitCue ? (
          <p className="inline-flex items-center gap-2 rounded-lg border border-zinc-300/80 bg-[#f6f3ee]/92 px-3 py-1.5 shadow-sm dark:border-slate-700/80 dark:bg-[#111824]/92">
            <span>Tip: Click the waving bot or desks, or</span>
            <button
              type="button"
              onClick={() => {
                onDismissFirstVisitCue();
                onStartTour();
              }}
              className="font-medium text-[#9a5b13] underline underline-offset-2 hover:text-zinc-950 dark:text-[#e09a48] dark:hover:text-white"
            >
              take the tour
            </button>
            <button
              type="button"
              onClick={onDismissFirstVisitCue}
              aria-label="Dismiss tip"
              className="ml-0.5 text-zinc-400 hover:text-zinc-800 dark:text-slate-500 dark:hover:text-white"
            >
              ×
            </button>
          </p>
        ) : (
          <p>
            Drag to orbit · Scroll to zoom ·{' '}
            {skillsOpen ? 'Click figure to close skills' : 'Click figure or desks'}
          </p>
        )}
      </div>
    </header>
  );
};
