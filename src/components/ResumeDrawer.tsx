import React, { useState } from 'react';
import { ArrowUpRight, Check, Copy, FileText, Pencil, Printer, Share2, X } from 'lucide-react';
import {
  LeetCodeProfile,
  LinkedInProfile,
  PortfolioProfile,
  ResumeProfile,
} from '../types/portfolio';
import { formatCompactNumber } from '../utils/github';

interface ResumeDrawerProps {
  open: boolean;
  onClose: () => void;
  resume: ResumeProfile;
  githubProfile: PortfolioProfile;
  totalStars: number;
  leetcodeProfile: LeetCodeProfile | null;
  linkedinProfile: LinkedInProfile | null;
  visitorMode: boolean;
  onOpenEditor: () => void;
  onOpenPrintResume: () => void;
  onOpenShareModal: () => void;
}

export const ResumeDrawer: React.FC<ResumeDrawerProps> = ({
  open,
  onClose,
  resume,
  githubProfile,
  totalStars,
  leetcodeProfile,
  linkedinProfile,
  visitorMode,
  onOpenEditor,
  onOpenPrintResume,
  onOpenShareModal,
}) => {
  const [copiedEmail, setCopiedEmail] = useState(false);

  if (!open) return null;

  const displayName =
    resume.fullName?.trim() || linkedinProfile?.fullName || githubProfile.name;
  const displayHeadline =
    resume.headline?.trim() || linkedinProfile?.headline || githubProfile.bio;
  const displayLocation =
    resume.location?.trim() || linkedinProfile?.location || githubProfile.location;

  const handleCopyEmail = async () => {
    if (!resume.email) return;
    try {
      await navigator.clipboard.writeText(resume.email);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // ignore clipboard errors gracefully
    }
  };

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-label="About, Education and Resume"
      className="no-print fixed top-16 right-4 z-30 flex max-h-[calc(100vh-11rem)] w-[min(430px,93vw)] flex-col rounded-xl border border-slate-300/90 bg-[#f6f3ee]/98 shadow-2xl dark:border-slate-700/85 dark:bg-[#0e1522]/98 sm:top-20 sm:right-7"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-zinc-200/80 px-5 pt-4 pb-3.5 dark:border-slate-800">
        <div className="min-w-0">
          <p className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#b47c38] dark:text-[#e09a48]">
            Candidate Dossier · CSE
          </p>
          <h2 className="font-display mt-0.5 truncate text-xl font-semibold text-zinc-950 dark:text-white">
            {displayName}
          </h2>
          {displayHeadline && (
            <p className="mt-0.5 text-xs leading-snug text-zinc-600 dark:text-slate-300">
              {displayHeadline}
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
            aria-label="Close resume drawer"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-200 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-[#c48b45] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs">
        {/* Live engineering snapshot */}
        <div className="font-mono-tabular grid grid-cols-3 gap-2 rounded-lg border border-zinc-200/90 bg-white/75 p-2.5 text-center dark:border-slate-800 dark:bg-slate-900/75">
          <div>
            <div className="text-sm font-semibold text-zinc-950 dark:text-white">
              {githubProfile.publicRepos}
            </div>
            <div className="text-[10px] text-zinc-500 dark:text-slate-400">GitHub Repos</div>
          </div>
          <div>
            <div className="text-sm font-semibold text-zinc-950 dark:text-white">
              {formatCompactNumber(totalStars)}
            </div>
            <div className="text-[10px] text-zinc-500 dark:text-slate-400">Project Stars</div>
          </div>
          <div>
            <div className="text-sm font-semibold text-zinc-950 dark:text-white">
              {leetcodeProfile ? leetcodeProfile.totalSolved : '—'}
            </div>
            <div className="text-[10px] text-zinc-500 dark:text-slate-400">LC Solved</div>
          </div>
        </div>

        {/* Education */}
        {(resume.university || resume.degree) && (
          <section className="space-y-1">
            <h3 className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-slate-400">
              Education
            </h3>
            <p className="text-sm font-semibold text-zinc-950 dark:text-white">
              {resume.university}
            </p>
            <p className="font-mono-tabular text-zinc-700 dark:text-slate-300">
              {[resume.degree, resume.graduationYear ? `Class of ${resume.graduationYear}` : '', resume.gpa]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {displayLocation && (
              <p className="text-zinc-500 dark:text-slate-400">{displayLocation}</p>
            )}
          </section>
        )}

        {/* About */}
        {resume.about && (
          <section className="space-y-1 border-t border-zinc-200/80 pt-3 dark:border-slate-800">
            <h3 className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-slate-400">
              About
            </h3>
            <p className="leading-relaxed text-zinc-700 dark:text-slate-300">{resume.about}</p>
          </section>
        )}

        {/* Experience */}
        {resume.experiences.length > 0 && (
          <section className="space-y-2.5 border-t border-zinc-200/80 pt-3 dark:border-slate-800">
            <h3 className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-slate-400">
              Experience & Research
            </h3>
            <div className="space-y-2.5">
              {resume.experiences.map((exp, idx) => (
                <div key={`${exp.role}-${idx}`} className="border-l-2 border-[#e09a48]/70 pl-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-zinc-900 dark:text-white">{exp.role}</span>
                    {exp.period && (
                      <span className="font-mono-tabular shrink-0 text-[11px] text-zinc-500 dark:text-slate-400">
                        {exp.period}
                      </span>
                    )}
                  </div>
                  <p className="text-zinc-600 dark:text-slate-400">{exp.org}</p>
                  {exp.impact && (
                    <p className="mt-0.5 leading-relaxed text-zinc-700 dark:text-slate-300">
                      {exp.impact}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Achievements & Coursework */}
        {resume.achievements.length > 0 && (
          <section className="space-y-1.5 border-t border-zinc-200/80 pt-3 dark:border-slate-800">
            <h3 className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-slate-400">
              Highlights
            </h3>
            <ul className="space-y-1 text-zinc-700 dark:text-slate-300">
              {resume.achievements.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#e09a48]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {resume.coursework.length > 0 && (
          <section className="space-y-1 border-t border-zinc-200/80 pt-3 dark:border-slate-800">
            <h3 className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-slate-400">
              Core Coursework
            </h3>
            <p className="leading-relaxed text-zinc-600 dark:text-slate-400">
              {resume.coursework.join(' · ')}
            </p>
          </section>
        )}
      </div>

      {/* Footer CTAs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200/80 px-5 py-3 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenPrintResume}
            className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-[#d9a05b] dark:text-[#0d1117] dark:hover:bg-[#e5b374]"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print / PDF</span>
          </button>
          {resume.resumeUrl && (
            <a
              href={resume.resumeUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Open external resume PDF"
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Link</span>
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
          {resume.email && (
            <button
              type="button"
              onClick={() => void handleCopyEmail()}
              title={`Copy ${resume.email}`}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {copiedEmail ? (
                <>
                  <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  <span>Email</span>
                </>
              )}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenShareModal}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Share2 className="h-3 w-3" aria-hidden="true" />
            <span>Share</span>
          </button>
          {!visitorMode && (
            <button
              type="button"
              onClick={onOpenEditor}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
              <span>Edit</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
