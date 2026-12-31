import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Eye, Pin, Search, X } from 'lucide-react';
import { PortfolioProject, RepoSortMode } from '../types/portfolio';
import { formatCompactNumber, formatUpdatedDate } from '../utils/github';

interface ProjectArchiveDrawerProps {
  open: boolean;
  onClose: () => void;
  allProjects: PortfolioProject[];
  activeProjectNames: Set<string>;
  pinnedRepos: string[];
  maxPins?: number;
  sortMode: RepoSortMode;
  onChangeSort: (mode: RepoSortMode) => void;
  visitorMode: boolean;
  onTogglePin: (repoName: string) => void;
  onClearPins: () => void;
  onInspectProject: (project: PortfolioProject) => void;
}

export const ProjectArchiveDrawer: React.FC<ProjectArchiveDrawerProps> = ({
  open,
  onClose,
  allProjects,
  activeProjectNames,
  pinnedRepos,
  maxPins = 6,
  sortMode,
  onChangeSort,
  visitorMode,
  onTogglePin,
  onClearPins,
  onInspectProject,
}) => {
  const [query, setQuery] = useState('');
  const [languageFilter, setLanguageFilter] = useState<string>('ALL');

  const languages = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of allProjects) {
      counts.set(p.language, (counts.get(p.language) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7)
      .map(([lang]) => lang);
  }, [allProjects]);

  const pinnedSet = useMemo(
    () => new Set(pinnedRepos.map((n) => n.toLowerCase())),
    [pinnedRepos],
  );

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allProjects.filter((p) => {
      if (languageFilter !== 'ALL' && p.language !== languageFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.displayName.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.language.toLowerCase().includes(q) ||
        p.topics.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [allProjects, query, languageFilter]);

  if (!open) return null;

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-label="Project archive and pinned 3D cards"
      className="no-print fixed top-16 right-4 z-30 flex max-h-[calc(100vh-18.5rem)] w-[min(460px,93vw)] flex-col rounded-xl border border-slate-300/90 bg-[#f6f3ee]/98 shadow-2xl dark:border-slate-700/85 dark:bg-[#0e1522]/98 sm:top-20 sm:right-7 sm:max-h-[calc(100vh-19.5rem)]"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-zinc-200/80 px-5 pt-4 pb-3 dark:border-slate-800">
        <div className="min-w-0">
          <p className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#b47c38] dark:text-[#e09a48]">
            Repository Archive · {allProjects.length} total
          </p>
          <h2 className="font-display mt-0.5 text-lg font-semibold text-zinc-950 dark:text-white">
            Browse &amp; Pin Projects
          </h2>
          {!visitorMode && (
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-slate-400">
              Pin up to {maxPins} repos to feature on the floating 3D cards ({pinnedRepos.length}/{maxPins} pinned).
            </p>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <span className="font-mono-tabular text-[10px] text-zinc-400 dark:text-slate-500">
            ESC
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project archive"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-200 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-[#c48b45] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="space-y-2.5 border-b border-zinc-200/80 px-5 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400 dark:text-slate-500"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, topic, or description..."
              aria-label="Search repositories"
              className="w-full rounded-lg border border-zinc-300 bg-white py-1.5 pr-3 pl-8 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>
          <div className="flex shrink-0 items-center gap-0.5 rounded-md bg-zinc-200/75 p-0.5 dark:bg-slate-800/85">
            <button
              type="button"
              onClick={() => onChangeSort('stars')}
              aria-pressed={sortMode === 'stars'}
              className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                sortMode === 'stars'
                  ? 'bg-white text-zinc-950 shadow-sm dark:bg-slate-950 dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-950 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Stars
            </button>
            <button
              type="button"
              onClick={() => onChangeSort('updated')}
              aria-pressed={sortMode === 'updated'}
              className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                sortMode === 'updated'
                  ? 'bg-white text-zinc-950 shadow-sm dark:bg-slate-950 dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-950 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Recent
            </button>
          </div>
        </div>

        {/* Language filter strip */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLanguageFilter('ALL')}
            aria-pressed={languageFilter === 'ALL'}
            className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
              languageFilter === 'ALL'
                ? 'border-[#c48b45] bg-[#c48b45]/15 text-[#9a5b13] dark:border-[#e09a48] dark:bg-[#e09a48]/20 dark:text-[#f2c484]'
                : 'border-zinc-300 bg-white text-zinc-600 hover:text-zinc-950 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            All ({allProjects.length})
          </button>
          {languages.map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setLanguageFilter(lang)}
              aria-pressed={languageFilter === lang}
              className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                languageFilter === lang
                  ? 'border-[#c48b45] bg-[#c48b45]/15 text-[#9a5b13] dark:border-[#e09a48] dark:bg-[#e09a48]/20 dark:text-[#f2c484]'
                  : 'border-zinc-300 bg-white text-zinc-600 hover:text-zinc-950 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {lang}
            </button>
          ))}
          {!visitorMode && pinnedRepos.length > 0 && (
            <button
              type="button"
              onClick={onClearPins}
              className="ml-auto text-[11px] text-zinc-500 underline underline-offset-2 hover:text-zinc-900 dark:text-slate-400 dark:hover:text-white"
            >
              Reset pins
            </button>
          )}
        </div>
      </div>

      {/* Results list */}
      <div className="flex-1 space-y-2.5 overflow-y-auto px-5 py-3">
        {filteredProjects.length === 0 ? (
          <p className="py-8 text-center text-xs text-zinc-500 dark:text-slate-400">
            No repositories match your current search or language filter.
          </p>
        ) : (
          filteredProjects.map((project) => {
            const isPinned = pinnedSet.has(project.name.toLowerCase());
            const isIn3D = activeProjectNames.has(project.name.toLowerCase());
            const pinLimitReached = !isPinned && pinnedRepos.length >= maxPins;

            return (
              <article
                key={project.id}
                className={`rounded-lg border p-3 transition-colors ${
                  isPinned
                    ? 'border-[#e09a48]/80 bg-[#e09a48]/8 dark:border-[#e09a48]/70 dark:bg-[#e09a48]/12'
                    : 'border-zinc-200/90 bg-white/80 dark:border-slate-800 dark:bg-slate-900/75'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: project.languageColor }}
                        aria-hidden="true"
                      />
                      <h3 className="truncate text-xs font-semibold text-zinc-950 dark:text-white">
                        {project.displayName}
                      </h3>
                      {isIn3D && (
                        <span className="font-mono-tabular shrink-0 rounded bg-zinc-200/80 px-1.5 py-0.5 text-[10px] text-zinc-700 dark:bg-slate-800 dark:text-slate-300">
                          3D
                        </span>
                      )}
                    </div>
                    <p className="font-mono-tabular mt-0.5 text-[11px] text-zinc-500 dark:text-slate-400">
                      {project.language} · {formatCompactNumber(project.stars)}★ · Updated{' '}
                      {formatUpdatedDate(project.updatedAt)}
                    </p>
                  </div>

                  {!visitorMode && (
                    <button
                      type="button"
                      onClick={() => onTogglePin(project.name)}
                      disabled={pinLimitReached}
                      aria-pressed={isPinned}
                      title={
                        isPinned
                          ? 'Unpin from 3D cards'
                          : pinLimitReached
                            ? `Max ${maxPins} pinned repos reached`
                            : 'Pin to 3D cards'
                      }
                      className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#c48b45] ${
                        isPinned
                          ? 'border-[#c48b45] bg-[#c48b45] text-white dark:border-[#e09a48] dark:bg-[#e09a48] dark:text-[#0d1117]'
                          : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                      }`}
                    >
                      <Pin className="h-3 w-3" aria-hidden="true" />
                      <span>{isPinned ? 'Pinned' : 'Pin'}</span>
                    </button>
                  )}
                </div>

                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-zinc-600 dark:text-slate-300">
                  {project.description}
                </p>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1 overflow-hidden">
                    {project.topics.slice(0, 3).map((topic) => (
                      <span
                        key={topic}
                        className="font-mono-tabular rounded border border-zinc-200 bg-zinc-100/80 px-1.5 py-0.5 text-[10px] text-zinc-600 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-400"
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onInspectProject(project)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9a5b13] hover:underline dark:text-[#e09a48]"
                    >
                      <Eye className="h-3 w-3" aria-hidden="true" />
                      <span>Inspect</span>
                    </button>
                    <a
                      href={project.htmlUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-[11px] font-medium text-zinc-600 hover:text-zinc-950 dark:text-slate-400 dark:hover:text-white"
                    >
                      <span>Code</span>
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </aside>
  );
};
