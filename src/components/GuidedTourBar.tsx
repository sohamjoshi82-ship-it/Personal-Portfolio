import React from 'react';
import { ChevronLeft, ChevronRight, Compass, X } from 'lucide-react';

export interface TourStop {
  id: 'portrait' | 'projects' | 'skills' | 'consoles' | 'resume';
  stepLabel: string;
  title: string;
  description: string;
}

export const TOUR_STOPS: TourStop[] = [
  {
    id: 'portrait',
    stepLabel: '01 / 05',
    title: 'Center Portrait & Studio',
    description:
      'Orbit freely around the centerpiece. Click the portrait pedestal at any time to burst skill dials into 3D space.',
  },
  {
    id: 'projects',
    stepLabel: '02 / 05',
    title: 'Floating GitHub Projects',
    description:
      'Six live project cards arc around the studio with star counts, language accents, and README previews. Open Archive to pin favorites.',
  },
  {
    id: 'skills',
    stepLabel: '03 / 05',
    title: '3D Skill Telemetry Dials',
    description:
      'Dials derive live from GitHub languages, repository topics, LeetCode tags, and LinkedIn skills. Click any dial for details.',
  },
  {
    id: 'consoles',
    stepLabel: '04 / 05',
    title: 'LeetCode & LinkedIn Pedestals',
    description:
      'Grounded hardware consoles display competitive problem stats and professional profile links right inside the workshop.',
  },
  {
    id: 'resume',
    stepLabel: '05 / 05',
    title: 'Resume Workstation & Print CV',
    description:
      'Click the BIO.MD desk or open Resume to review education, experience, copy contact email, or print a single-page PDF.',
  },
];

interface GuidedTourBarProps {
  active: boolean;
  stepIndex: number;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

export const GuidedTourBar: React.FC<GuidedTourBarProps> = ({
  active,
  stepIndex,
  onPrev,
  onNext,
  onClose,
}) => {
  if (!active) return null;

  const stop = TOUR_STOPS[Math.max(0, Math.min(stepIndex, TOUR_STOPS.length - 1))];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STOPS.length - 1;
  const progressPct = ((stepIndex + 1) / TOUR_STOPS.length) * 100;

  return (
    <aside
      role="region"
      aria-label="Guided portfolio tour"
      className="no-print fixed top-24 left-1/2 z-30 w-[min(460px,92vw)] -translate-x-1/2 overflow-hidden rounded-xl border border-slate-300/90 bg-[#f6f3ee]/98 shadow-2xl dark:border-slate-700/85 dark:bg-[#0e1522]/98 sm:top-6"
    >
      {/* Progress bar */}
      <div className="h-1 w-full bg-zinc-200 dark:bg-slate-800">
        <div
          className="h-full bg-[#c48b45] transition-all duration-300 dark:bg-[#e09a48]"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#c48b45]/15 text-[#9a5b13] dark:bg-[#e09a48]/20 dark:text-[#f2c484]">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#b47c38] dark:text-[#e09a48]">
                  Tour {stop.stepLabel}
                </span>
              </div>
              <h2 className="font-display text-sm font-semibold text-zinc-950 dark:text-white">
                {stop.title}
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-600 dark:text-slate-300">
                {stop.description}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Exit guided tour"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-200 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-[#c48b45] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-200/80 pt-2.5 dark:border-slate-800">
          <span className="font-mono-tabular text-[10px] text-zinc-500 dark:text-slate-400">
            ESC to exit anytime
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPrev}
              disabled={isFirst}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#c48b45] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={isLast ? onClose : onNext}
              className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-[#c48b45] dark:bg-[#e09a48] dark:text-[#0d1117] dark:hover:bg-[#ebb16a]"
            >
              <span>{isLast ? 'Finish Tour' : 'Next'}</span>
              {!isLast && <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
