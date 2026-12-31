import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Moon,
  Sun,
  Volume2,
  VolumeX,
  RotateCcw,
  RefreshCw,
  ImagePlus,
  Link2,
  X,
} from 'lucide-react';
import { CameraPreset, ThemeMode } from '../types/portfolio';

interface ControlDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  preset: CameraPreset;
  skillsOpen: boolean;
  resumeOpen: boolean;
  onSelectOverview: () => void;
  onToggleSkills: () => void;
  onSelectProjects: () => void;
  onToggleResume: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  onResetCamera: () => void;
  githubUsername: string;
  isLoadingGithub: boolean;
  githubNotice: string | null;
  onDismissNotice: () => void;
  onLoadGithubUser: (username: string) => void;
  onUploadPortrait: (file: File) => void;
  syncPanelOpen: boolean;
  onToggleSyncPanel: () => void;
  syncedAccountsCount: number;
  visitorMode: boolean;
  tourActive: boolean;
  onToggleTour: () => void;
  topSlot?: React.ReactNode;
}

export const ControlDock: React.FC<ControlDockProps> = ({
  collapsed,
  onToggleCollapse,
  preset,
  skillsOpen,
  resumeOpen,
  onSelectOverview,
  onToggleSkills,
  onSelectProjects,
  onToggleResume,
  theme,
  onToggleTheme,
  audioEnabled,
  onToggleAudio,
  onResetCamera,
  githubUsername,
  isLoadingGithub,
  githubNotice,
  onDismissNotice,
  onLoadGithubUser,
  onUploadPortrait,
  syncPanelOpen,
  onToggleSyncPanel,
  syncedAccountsCount,
  visitorMode,
  tourActive,
  onToggleTour,
  topSlot,
}) => {
  const [inputUser, setInputUser] = useState(githubUsername);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setInputUser(githubUsername);
  }, [githubUsername]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadPortrait(file);
    }
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onLoadGithubUser(inputUser);
  };

  const isProjectsView = preset === 'projects' || preset === 'focus-project';
  const isOverviewView = preset === 'overview' && !skillsOpen && !resumeOpen;

  return (
    <div className="no-print pointer-events-none fixed bottom-4 left-1/2 z-20 flex w-[min(1060px,95vw)] -translate-x-1/2 flex-col items-center gap-1.5 sm:bottom-5">
      {/* Subtle inline dismissible notice only when sync needs attention */}
      {!collapsed && githubNotice && (
        <div
          role="status"
          className="pointer-events-auto inline-flex items-center gap-2 rounded-lg border border-zinc-300/80 bg-[#f6f3ee]/95 px-3 py-1.5 text-xs text-zinc-700 shadow-sm dark:border-slate-700/80 dark:bg-[#131922]/95 dark:text-slate-300"
        >
          <span>{githubNotice}</span>
          <button
            type="button"
            onClick={onDismissNotice}
            aria-label="Dismiss notification"
            className="rounded p-0.5 text-zinc-500 transition-colors hover:bg-zinc-200 hover:text-zinc-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      )}

      {!collapsed && topSlot}

      {/* Collapse / Expand toggle tab */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Show controls' : 'Hide controls'}
        className="pointer-events-auto inline-flex items-center gap-1.5 rounded-t-lg rounded-b-sm border border-zinc-300/80 bg-[#f6f3ee]/95 px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c48b45] dark:border-slate-700/80 dark:bg-[#131922]/95 dark:text-slate-300 dark:hover:text-white"
      >
        {collapsed ? (
          <>
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Controls</span>
          </>
        ) : (
          <>
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hide</span>
          </>
        )}
      </button>

      {/* Main Dock Bar (solid/rgba surface, NO backdrop-filter over WebGL) */}
      <nav
        aria-label="Portfolio controls"
        className={`pointer-events-auto w-full rounded-xl border border-zinc-300/80 bg-[#f6f3ee]/95 p-2 shadow-lg transition-transform duration-200 ease-out dark:border-slate-700/80 dark:bg-[#131922]/95 ${
          collapsed ? 'pointer-events-none translate-y-[140%] opacity-0 h-0 overflow-hidden p-0 border-0' : 'translate-y-0 opacity-100'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Zone 1: View & Skill pop controls */}
          <div className="flex items-center gap-1 rounded-lg bg-zinc-200/75 p-1 dark:bg-slate-800/85">
            <button
              type="button"
              onClick={onSelectOverview}
              aria-pressed={isOverviewView}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#c48b45] ${
                isOverviewView
                  ? 'bg-white text-zinc-950 shadow-sm dark:bg-slate-950 dark:text-white'
                  : 'text-zinc-700 hover:text-zinc-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Overview
            </button>
            <button
              type="button"
              onClick={onToggleSkills}
              aria-pressed={skillsOpen}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#c48b45] ${
                skillsOpen
                  ? 'bg-[#c48b45] text-white shadow-sm dark:bg-[#d9a05b] dark:text-[#0d1117]'
                  : 'text-zinc-700 hover:text-zinc-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Skills
            </button>
            <button
              type="button"
              onClick={onSelectProjects}
              aria-pressed={isProjectsView}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#c48b45] ${
                isProjectsView
                  ? 'bg-white text-zinc-950 shadow-sm dark:bg-slate-950 dark:text-white'
                  : 'text-zinc-700 hover:text-zinc-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Projects
            </button>
            <button
              type="button"
              onClick={onToggleResume}
              aria-pressed={resumeOpen}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#c48b45] ${
                resumeOpen
                  ? 'bg-white text-zinc-950 shadow-sm dark:bg-slate-950 dark:text-white'
                  : 'text-zinc-700 hover:text-zinc-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Resume
            </button>
          </div>

          {/* Zone 2: Live GitHub Sync (hidden in locked visitor view) */}
          {!visitorMode && (
            <form onSubmit={handleSubmit} className="order-3 flex w-full min-w-0 items-center gap-1.5 sm:order-none sm:w-auto sm:flex-1 sm:max-w-[230px]">
              <label htmlFor="github-username-input" className="sr-only">
                GitHub username
              </label>
              <input
                id="github-username-input"
                type="text"
                value={inputUser}
                onChange={(e) => setInputUser(e.target.value)}
                placeholder="GitHub username"
                autoComplete="off"
                className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#c48b45] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
              <button
                type="submit"
                disabled={isLoadingGithub}
                className="inline-flex whitespace-nowrap shrink-0 items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#c48b45] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <RefreshCw
                  className={`h-3 w-3 ${isLoadingGithub ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{isLoadingGithub ? 'Loading' : 'Sync'}</span>
              </button>
            </form>
          )}

          {/* Zone 3: Tour, Profiles, Portrait, Theme, Audio & Reset */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleTour}
              aria-pressed={tourActive}
              aria-label={tourActive ? 'Exit guided tour' : 'Start guided tour'}
              className={`inline-flex whitespace-nowrap shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#e09a48] ${
                tourActive
                  ? 'border-[#e09a48] bg-[#e09a48]/15 text-[#9a5b13] dark:border-[#e09a48] dark:bg-[#e09a48]/20 dark:text-[#f2c484]'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tour</span>
            </button>

            {!visitorMode && (
              <>
                <button
                  type="button"
                  onClick={onToggleSyncPanel}
                  aria-expanded={syncPanelOpen}
                  aria-label="Sync GitHub, LeetCode, and LinkedIn profiles"
                  className={`inline-flex whitespace-nowrap shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#e09a48] ${
                    syncPanelOpen
                      ? 'border-[#e09a48] bg-[#e09a48]/15 text-[#9a5b13] dark:border-[#e09a48] dark:bg-[#e09a48]/20 dark:text-[#f2c484]'
                      : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Profiles{syncedAccountsCount > 1 ? ` (${syncedAccountsCount})` : ''}</span>
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                  aria-label="Upload portrait photo"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Upload your portrait photo"
                  title="Upload your portrait photo"
                  className="inline-flex whitespace-nowrap shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#e09a48] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Photo</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light studio lighting' : 'Switch to dark studio lighting'}
              aria-pressed={theme === 'dark'}
              className="inline-flex whitespace-nowrap shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#e09a48] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-[#e09a48]" aria-hidden="true" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-slate-700" aria-hidden="true" />
                  <span>Dark</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleAudio}
              aria-label={audioEnabled ? 'Mute ambient audio' : 'Enable ambient audio'}
              aria-pressed={audioEnabled}
              className={`inline-flex whitespace-nowrap shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#e09a48] ${
                audioEnabled
                  ? 'border-[#e09a48] bg-[#e09a48]/15 text-[#9a5b13] dark:border-[#e09a48] dark:bg-[#e09a48]/20 dark:text-[#f2c484]'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {audioEnabled ? (
                <>
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sound</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Muted</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onResetCamera}
              aria-label="Reset camera view"
              className="inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-[#e09a48] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </nav>
    </div>
  );
};
