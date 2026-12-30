import React from 'react';
import { PortfolioProfile } from '../types/portfolio';
import { formatCompactNumber } from '../utils/github';

interface TopBrandProps {
  profile: PortfolioProfile;
  totalStars: number;
  hoveredLabel: string | null;
  skillsOpen: boolean;
}

export const TopBrand: React.FC<TopBrandProps> = ({
  profile,
  totalStars,
  hoveredLabel,
  skillsOpen,
}) => {
  const sourceText = profile.isLive ? 'Live from GitHub' : 'Showcase preview';
  const metaParts: string[] = [];
  if (profile.publicRepos > 0) {
    metaParts.push(`${profile.publicRepos} public repos`);
  }
  if (totalStars > 0) {
    metaParts.push(`${formatCompactNumber(totalStars)} stars`);
  }
  metaParts.push(sourceText);

  return (
    <header className="pointer-events-none fixed top-5 left-5 right-5 z-10 flex items-start justify-between gap-4 sm:top-6 sm:left-7 sm:right-7">
      <div className="pointer-events-auto max-w-md">
        <a
          href={profile.htmlUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-display block text-xl font-semibold tracking-tight text-zinc-900 transition-colors hover:text-[#b47c38] dark:text-slate-100 dark:hover:text-[#e3b274] sm:text-2xl"
        >
          {profile.name}
        </a>
        <p className="font-mono-tabular mt-0.5 text-xs text-zinc-600 dark:text-slate-400">
          {metaParts.join(' · ')}
        </p>
      </div>

      <div className="hidden text-right text-xs text-zinc-600 dark:text-slate-400 sm:block">
        {hoveredLabel ? (
          <p className="font-medium text-zinc-900 dark:text-slate-100">{hoveredLabel}</p>
        ) : (
          <p>
            Drag to orbit · Scroll to zoom ·{' '}
            {skillsOpen ? 'Click figure to close skills' : 'Click figure to pop skills'}
          </p>
        )}
      </div>
    </header>
  );
};
