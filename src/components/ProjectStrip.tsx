import React from 'react';
import { PortfolioProject, RepoSortMode } from '../types/portfolio';
import { formatCompactNumber } from '../utils/github';

interface ProjectStripProps {
  visible: boolean;
  projects: PortfolioProject[];
  selectedProjectId: string | null;
  sortMode: RepoSortMode;
  onChangeSort: (mode: RepoSortMode) => void;
  onFocusProject: (project: PortfolioProject) => void;
}

export const ProjectStrip: React.FC<ProjectStripProps> = ({
  visible,
  projects,
  selectedProjectId,
  sortMode,
  onChangeSort,
  onFocusProject,
}) => {
  if (!visible || projects.length === 0) return null;

  return (
    <section
      aria-label="Synced GitHub repositories"
      className="pointer-events-auto w-full rounded-xl border border-zinc-300/80 bg-[#f6f3ee]/95 p-2 shadow-lg dark:border-slate-700/80 dark:bg-[#131922]/95"
    >
      <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
        <p className="text-xs font-medium text-zinc-700 dark:text-slate-300">
          Synced repositories ({projects.length})
        </p>
        <div className="flex items-center gap-1 rounded-md bg-zinc-200/75 p-0.5 dark:bg-slate-800/85">
          <button
            type="button"
            onClick={() => onChangeSort('stars')}
            aria-pressed={sortMode === 'stars'}
            className={`whitespace-nowrap shrink-0 rounded px-2 py-0.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#c48b45] ${
              sortMode === 'stars'
                ? 'bg-white text-zinc-950 shadow-sm dark:bg-slate-950 dark:text-white'
                : 'text-zinc-600 hover:text-zinc-950 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Top starred
          </button>
          <button
            type="button"
            onClick={() => onChangeSort('updated')}
            aria-pressed={sortMode === 'updated'}
            className={`whitespace-nowrap shrink-0 rounded px-2 py-0.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#c48b45] ${
              sortMode === 'updated'
                ? 'bg-white text-zinc-950 shadow-sm dark:bg-slate-950 dark:text-white'
                : 'text-zinc-600 hover:text-zinc-950 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Recent
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
        {projects.map((project) => {
          const isSelected = project.id === selectedProjectId;
          const shortLang =
            project.language === 'JavaScript'
              ? 'JS'
              : project.language === 'TypeScript'
                ? 'TS'
                : project.language;
          return (
            <button
              key={project.id}
              type="button"
              onClick={() => onFocusProject(project)}
              aria-pressed={isSelected}
              className={`min-w-0 rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#e09a48] ${
                isSelected
                  ? 'border-[#e09a48] bg-[#e09a48]/14 text-slate-950 dark:border-[#e09a48] dark:bg-[#e09a48]/18 dark:text-white'
                  : 'border-slate-200 bg-white/85 text-slate-800 hover:border-slate-400 dark:border-slate-700/70 dark:bg-slate-900/75 dark:text-slate-200 dark:hover:border-slate-500'
              }`}
            >
              <span className="block truncate text-xs font-semibold">{project.displayName}</span>
              <span className="font-mono-tabular mt-0.5 flex items-center justify-between gap-1 text-[11px] text-slate-600 dark:text-slate-400">
                <span className="truncate">{shortLang}</span>
                <span className="shrink-0">{formatCompactNumber(project.stars)}★</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
