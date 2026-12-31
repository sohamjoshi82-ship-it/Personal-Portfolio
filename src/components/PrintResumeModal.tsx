import React, { useState } from 'react';
import { Check, Copy, Printer, X } from 'lucide-react';
import {
  LeetCodeProfile,
  LinkedInProfile,
  PortfolioProfile,
  PortfolioProject,
  ResumeProfile,
  SkillItem,
} from '../types/portfolio';
import { formatCompactNumber } from '../utils/github';

interface PrintResumeModalProps {
  open: boolean;
  onClose: () => void;
  resume: ResumeProfile;
  githubProfile: PortfolioProfile;
  featuredProjects: PortfolioProject[];
  skills: SkillItem[];
  totalStars: number;
  leetcodeProfile: LeetCodeProfile | null;
  linkedinProfile: LinkedInProfile | null;
}

export const PrintResumeModal: React.FC<PrintResumeModalProps> = ({
  open,
  onClose,
  resume,
  githubProfile,
  featuredProjects,
  skills,
  totalStars,
  leetcodeProfile,
  linkedinProfile,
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
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Printable Resume Preview"
      className="print-resume-overlay fixed inset-0 z-50 flex flex-col items-center justify-center bg-zinc-950/75 p-4 sm:p-6"
    >
      {/* Top toolbar (hidden in print) */}
      <div className="no-print mb-3 flex w-full max-w-[800px] items-center justify-between gap-2 rounded-xl border border-slate-300/90 bg-[#f6f3ee] px-4 py-2.5 shadow-lg dark:border-slate-700 dark:bg-[#0e1522]">
        <div>
          <p className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#b47c38] dark:text-[#e09a48]">
            Print Preview · Single-Page CV
          </p>
          <p className="text-xs text-zinc-600 dark:text-slate-400">
            Save as PDF or print directly from your browser
          </p>
        </div>
        <div className="flex items-center gap-2">
          {resume.email && (
            <button
              type="button"
              onClick={() => void handleCopyEmail()}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {copiedEmail ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy Email</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-700 dark:bg-[#e09a48] dark:text-[#0d1117] dark:hover:bg-[#ebb16a]"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print / Save PDF</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close print resume preview"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-200 hover:text-zinc-950 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Printable single-page white sheet */}
      <article className="print-resume-sheet w-full max-w-[800px] max-h-[82vh] overflow-y-auto rounded-lg bg-white p-7 text-zinc-900 shadow-2xl sm:p-10">
        {/* Candidate header */}
        <header className="border-b-2 border-zinc-900 pb-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-950">
              {displayName}
            </h1>
            <div className="font-mono-tabular text-[11px] text-zinc-600">
              {[
                displayLocation,
                resume.email,
                `github.com/${githubProfile.username}`,
                linkedinProfile?.handle ? `linkedin.com/in/${linkedinProfile.handle}` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </div>
          </div>
          {displayHeadline && (
            <p className="mt-1 text-xs font-medium text-zinc-700">{displayHeadline}</p>
          )}
        </header>

        {/* Summary */}
        {resume.about && (
          <section className="mt-4">
            <h2 className="font-mono-tabular text-[10px] font-bold uppercase tracking-widest text-zinc-500">
              Summary
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-800">{resume.about}</p>
          </section>
        )}

        {/* Education & Verified Stats */}
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {(resume.university || resume.degree) && (
            <section className="sm:col-span-2">
              <h2 className="font-mono-tabular text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                Education
              </h2>
              <p className="mt-1 text-xs font-bold text-zinc-950">{resume.university}</p>
              <p className="text-xs text-zinc-700">
                {[
                  resume.degree,
                  resume.graduationYear ? `Class of ${resume.graduationYear}` : '',
                  resume.gpa,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {resume.coursework.length > 0 && (
                <p className="mt-1 text-[11px] text-zinc-600">
                  <span className="font-semibold">Coursework:</span> {resume.coursework.join(', ')}
                </p>
              )}
            </section>
          )}

          <section>
            <h2 className="font-mono-tabular text-[10px] font-bold uppercase tracking-widest text-zinc-500">
              Engineering Metrics
            </h2>
            <ul className="font-mono-tabular mt-1 space-y-0.5 text-[11px] text-zinc-800">
              <li>{githubProfile.publicRepos} Public GitHub Repos</li>
              <li>{formatCompactNumber(totalStars)} Total Featured Stars</li>
              {leetcodeProfile && (
                <li>
                  LeetCode: {leetcodeProfile.totalSolved} Solved (E:{leetcodeProfile.easySolved} / M:
                  {leetcodeProfile.mediumSolved} / H:{leetcodeProfile.hardSolved})
                </li>
              )}
            </ul>
          </section>
        </div>

        {/* Technical Skills */}
        {skills.length > 0 && (
          <section className="mt-4 border-t border-zinc-200 pt-3">
            <h2 className="font-mono-tabular text-[10px] font-bold uppercase tracking-widest text-zinc-500">
              Technical Skills
            </h2>
            <p className="mt-1 text-xs text-zinc-800">
              {skills.map((s) => s.name).join(' · ')}
            </p>
          </section>
        )}

        {/* Experience */}
        {resume.experiences.length > 0 && (
          <section className="mt-4 border-t border-zinc-200 pt-3">
            <h2 className="font-mono-tabular text-[10px] font-bold uppercase tracking-widest text-zinc-500">
              Experience &amp; Research
            </h2>
            <div className="mt-1.5 space-y-2.5">
              {resume.experiences.map((exp, idx) => (
                <div key={`${exp.role}-${idx}`}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-bold text-zinc-950">
                      {exp.role} — <span className="font-medium text-zinc-700">{exp.org}</span>
                    </span>
                    {exp.period && (
                      <span className="font-mono-tabular shrink-0 text-[11px] text-zinc-500">
                        {exp.period}
                      </span>
                    )}
                  </div>
                  {exp.impact && (
                    <p className="mt-0.5 text-xs leading-relaxed text-zinc-700">{exp.impact}</p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Selected Projects */}
        {featuredProjects.length > 0 && (
          <section className="mt-4 border-t border-zinc-200 pt-3">
            <h2 className="font-mono-tabular text-[10px] font-bold uppercase tracking-widest text-zinc-500">
              Selected Projects
            </h2>
            <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
              {featuredProjects.slice(0, 6).map((proj) => (
                <div key={proj.id} className="rounded border border-zinc-200 p-2">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="truncate font-bold text-zinc-950">{proj.displayName}</span>
                    <span className="font-mono-tabular shrink-0 text-[10px] text-zinc-600">
                      {proj.language} · {formatCompactNumber(proj.stars)}★
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-zinc-700">
                    {proj.description}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Highlights */}
        {resume.achievements.length > 0 && (
          <section className="mt-4 border-t border-zinc-200 pt-3">
            <h2 className="font-mono-tabular text-[10px] font-bold uppercase tracking-widest text-zinc-500">
              Highlights &amp; Achievements
            </h2>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-zinc-800">
              {resume.achievements.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </div>
  );
};
