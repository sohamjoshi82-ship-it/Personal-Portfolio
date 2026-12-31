import React, { useEffect, useState } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import { RepoReadmePreview, SelectedItem } from '../types/portfolio';
import {
  fetchRepoReadmePreview,
  formatCompactNumber,
  formatUpdatedDate,
  getLanguageColor,
} from '../utils/github';

interface DetailInspectorProps {
  item: SelectedItem;
  onClose: () => void;
}

export const DetailInspector: React.FC<DetailInspectorProps> = ({ item, onClose }) => {
  const [readmePreview, setReadmePreview] = useState<RepoReadmePreview | null>(null);
  const [isLoadingReadme, setIsLoadingReadme] = useState(false);

  const projectHtmlUrl = item?.type === 'project' ? item.data.htmlUrl : '';
  const projectName = item?.type === 'project' ? item.data.name : '';

  useEffect(() => {
    if (!projectHtmlUrl) {
      setReadmePreview(null);
      setIsLoadingReadme(false);
      return;
    }

    let cancelled = false;
    setIsLoadingReadme(true);
    setReadmePreview(null);

    void fetchRepoReadmePreview(projectHtmlUrl, projectName).then((preview) => {
      if (cancelled) return;
      setReadmePreview(preview);
      setIsLoadingReadme(false);
    });

    return () => {
      cancelled = true;
    };
  }, [projectHtmlUrl, projectName]);

  if (!item) return null;

  const skillSourceLabel =
    item.type === 'skill'
      ? item.data.source === 'github'
        ? 'View on GitHub'
        : item.data.source === 'leetcode'
          ? 'View on LeetCode'
          : item.data.source === 'linkedin'
            ? 'View on LinkedIn'
            : null
      : null;

  return (
    <aside
      aria-label={item.type === 'project' ? 'Project details' : 'Skill details'}
      className="no-print fixed top-16 right-4 z-20 flex max-h-[calc(100vh-11rem)] w-[min(390px,92vw)] flex-col rounded-xl border border-slate-300/90 bg-[#f4f6f9]/95 p-5 shadow-xl dark:border-slate-700/85 dark:bg-[#0e1522]/95 sm:top-20 sm:right-7"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {item.type === 'project' ? (
            <>
              <p className="font-mono-tabular text-xs text-zinc-600 dark:text-slate-400">
                {item.data.language} · {formatCompactNumber(item.data.stars)} stars ·{' '}
                {formatUpdatedDate(item.data.updatedAt)}
              </p>
              <h2 className="font-display mt-1 text-lg font-semibold leading-snug text-zinc-950 dark:text-white">
                {item.data.displayName}
              </h2>
            </>
          ) : (
            <>
              <p className="font-mono-tabular text-xs text-zinc-600 dark:text-slate-400">
                {item.data.category} · {item.data.years}
              </p>
              <h2 className="font-display mt-1 text-lg font-semibold leading-snug text-zinc-950 dark:text-white">
                {item.data.name}
              </h2>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-200 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-[#c48b45] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 flex-1 space-y-3 overflow-y-auto pr-0.5">
        <p className="text-sm leading-relaxed text-zinc-700 dark:text-slate-300">
          {item.type === 'project' ? item.data.description : item.data.summary}
        </p>

        {/* Live README & Language Breakdown for Projects */}
        {item.type === 'project' && (
          <div className="space-y-2.5 border-t border-zinc-200/80 pt-3 dark:border-slate-800">
            {readmePreview && readmePreview.languages.length > 0 && (
              <div>
                <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-slate-800">
                  {readmePreview.languages.map((lang) => (
                    <div
                      key={lang.name}
                      style={{
                        width: `${lang.pct}%`,
                        backgroundColor: getLanguageColor(lang.name),
                      }}
                    />
                  ))}
                </div>
                <p className="font-mono-tabular mt-1.5 text-[11px] text-zinc-600 dark:text-slate-400">
                  {readmePreview.languages.map((l) => `${l.name} ${l.pct}%`).join(' · ')}
                </p>
              </div>
            )}

            {isLoadingReadme ? (
              <p className="font-mono-tabular text-xs text-zinc-500 dark:text-slate-400">
                Fetching README summary from GitHub...
              </p>
            ) : readmePreview?.foundReadme ? (
              <div className="space-y-2 rounded-lg border border-zinc-200/80 bg-white/75 p-3 dark:border-slate-800 dark:bg-slate-900/75">
                <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-slate-400">
                  README Overview
                </p>
                {readmePreview.excerpt && (
                  <p className="text-xs leading-relaxed text-zinc-700 dark:text-slate-300">
                    {readmePreview.excerpt}
                  </p>
                )}
                {readmePreview.highlights.length > 0 && (
                  <ul className="space-y-1 text-xs text-zinc-600 dark:text-slate-400">
                    {readmePreview.highlights.map((bullet, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#e09a48]" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>
        )}

        {/* Structured live breakdown (GitHub repos/stars, LeetCode Easy/Med/Hard) */}
        {item.type === 'skill' && item.data.breakdown && item.data.breakdown.length > 0 && (
          <div className="font-mono-tabular flex flex-wrap gap-3 border-t border-zinc-200/80 pt-3 text-xs dark:border-slate-800">
            {item.data.breakdown.map((m) => (
              <div key={m.label}>
                <span className="font-semibold text-zinc-950 dark:text-white">{m.value}</span>{' '}
                <span className="text-zinc-500 dark:text-slate-400">{m.label}</span>
              </div>
            ))}
          </div>
        )}

        {/* Unboxed typographic topic/tool list separated by middle dots */}
        {item.type === 'project' && item.data.topics.length > 0 && (
          <p className="text-xs text-zinc-600 dark:text-slate-400">
            {item.data.topics.join(' · ')}
          </p>
        )}
        {item.type === 'skill' && item.data.tools.length > 0 && (
          <p className="text-xs text-zinc-600 dark:text-slate-400">
            {item.data.tools.join(' · ')}
          </p>
        )}
      </div>

      {item.type === 'project' && (
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-zinc-200 pt-3.5 dark:border-slate-800">
          <a
            href={item.data.htmlUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-[#c48b45] dark:bg-[#d9a05b] dark:text-[#0d1117] dark:hover:bg-[#e5b374]"
          >
            <span>View on GitHub</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          {item.data.homepage && (
            <a
              href={item.data.homepage}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-700 underline decoration-zinc-400 underline-offset-4 transition-colors hover:text-zinc-950 dark:text-slate-300 dark:decoration-slate-600 dark:hover:text-white"
            >
              <span>Live demo</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      )}

      {item.type === 'skill' && item.data.sourceUrl && skillSourceLabel && (
        <div className="mt-4 border-t border-zinc-200 pt-3.5 dark:border-slate-800">
          <a
            href={item.data.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-[#c48b45] dark:bg-[#d9a05b] dark:text-[#0d1117] dark:hover:bg-[#e5b374]"
          >
            <span>{skillSourceLabel}</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      )}
    </aside>
  );
};
