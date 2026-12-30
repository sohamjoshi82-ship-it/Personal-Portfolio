import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  CameraPreset,
  LeetCodeProfile,
  LinkedInProfile,
  PortfolioProfile,
  PortfolioProject,
  RepoSortMode,
  ResumeProfile,
  SelectedItem,
  ThemeMode,
  WorkstationKind,
} from './types/portfolio';
import { PORTFOLIO_SKILLS } from './data/skills';
import {
  DEFAULT_GITHUB_USERNAME,
  DEFAULT_PORTRAIT_PATH,
  FALLBACK_PROFILE,
  FALLBACK_PROJECTS,
} from './data/fallbackPortfolio';
import {
  GitHubRepoResponse,
  fetchGitHubPortfolio,
  sanitizeGitHubUsername,
  sumProjectStars,
} from './utils/github';
import { fetchLeetCodeProfile, sanitizeLeetCodeUsername } from './utils/leetcode';
import { loadSavedLinkedInProfile, saveLinkedInProfile } from './utils/linkedin';
import { loadSavedResumeProfile, saveResumeProfile } from './utils/resumeStorage';
import { buildPortfolioShareUrl, parsePortfolioShareParams } from './utils/shareLink';
import { buildSkillsFromProfiles } from './utils/skillsBuilder';
import { AmbientAudioEngine } from './utils/audioEngine';
import { PortfolioScene } from './three/PortfolioScene';
import { TopBrand } from './components/TopBrand';
import { ControlDock } from './components/ControlDock';
import { ProjectStrip } from './components/ProjectStrip';
import { DetailInspector } from './components/DetailInspector';
import { ProfileSyncPanel, SyncTab } from './components/ProfileSyncPanel';
import { ResumeDrawer } from './components/ResumeDrawer';

const STORAGE_KEYS = {
  theme: 'atelier_3d_theme',
  githubUser: 'atelier_3d_github_user',
  leetcodeUser: 'atelier_3d_leetcode_user',
  customPortrait: 'atelier_3d_custom_portrait',
};

function getInitialShareConfig() {
  if (typeof window === 'undefined') return parsePortfolioShareParams('');
  return parsePortfolioShareParams(window.location.search);
}

function getInitialCustomPortrait(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.customPortrait) || '';
  } catch {
    return '';
  }
}

function getInitialTheme(sharedTheme?: ThemeMode): ThemeMode {
  if (sharedTheme) return sharedTheme;
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage failures
  }
  return 'dark';
}

function getInitialUsername(sharedGithub?: string): string {
  if (sharedGithub) return sharedGithub;
  try {
    const saved = sanitizeGitHubUsername(localStorage.getItem(STORAGE_KEYS.githubUser) || '');
    if (saved) return saved;
  } catch {
    // ignore storage failures
  }
  return DEFAULT_GITHUB_USERNAME;
}

function getInitialLeetcodeUsername(sharedLeetcode?: string): string {
  if (sharedLeetcode) return sharedLeetcode;
  try {
    return sanitizeLeetCodeUsername(localStorage.getItem(STORAGE_KEYS.leetcodeUser) || '');
  } catch {
    return '';
  }
}

function getInitialLinkedIn(patch?: Partial<LinkedInProfile>): LinkedInProfile | null {
  const saved = loadSavedLinkedInProfile();
  if (!patch) return saved;
  return {
    profileUrl: patch.profileUrl ?? saved?.profileUrl ?? '',
    handle: patch.handle ?? saved?.handle ?? '',
    fullName: patch.fullName ?? saved?.fullName ?? '',
    headline: patch.headline ?? saved?.headline ?? '',
    company: patch.company ?? saved?.company ?? '',
    location: patch.location ?? saved?.location ?? '',
    about: saved?.about ?? '',
    skills: patch.skills ?? saved?.skills ?? [],
    updatedAt: saved?.updatedAt ?? Date.now(),
  };
}

function getInitialResume(patch?: Partial<ResumeProfile>): ResumeProfile {
  const saved = loadSavedResumeProfile();
  if (!patch) return saved;
  return {
    ...saved,
    ...patch,
  };
}

export default function App() {
  const initialShare = useMemo(getInitialShareConfig, []);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<PortfolioScene | null>(null);
  const audioRef = useRef<AmbientAudioEngine | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme(initialShare.theme));
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [syncPanelOpen, setSyncPanelOpen] = useState(false);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [visitorPreviewOverride, setVisitorPreviewOverride] = useState(false);
  const isVisitorMode = initialShare.visitorView || visitorPreviewOverride;
  const [syncTabRequest, setSyncTabRequest] = useState<{
    tab: SyncTab;
    nonce: number;
  }>({ tab: 'leetcode', nonce: 0 });
  const [skillsOpen, setSkillsOpen] = useState(false);
  const [preset, setPreset] = useState<CameraPreset>('overview');
  const [selectedItem, setSelectedItem] = useState<SelectedItem>(null);
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const [githubUsername, setGithubUsername] = useState<string>(() =>
    getInitialUsername(initialShare.githubUsername),
  );
  const [customPortraitUrl, setCustomPortraitUrl] = useState<string>(getInitialCustomPortrait);
  const [sortMode, setSortMode] = useState<RepoSortMode>('stars');
  const [profile, setProfile] = useState<PortfolioProfile>(FALLBACK_PROFILE);
  const [projects, setProjects] = useState<PortfolioProject[]>(FALLBACK_PROJECTS);
  const projectsRef = useRef<PortfolioProject[]>(FALLBACK_PROJECTS);
  projectsRef.current = projects;
  const [rawGithubRepos, setRawGithubRepos] = useState<GitHubRepoResponse[]>([]);
  const [isLoadingGithub, setIsLoadingGithub] = useState(false);
  const [githubNotice, setGithubNotice] = useState<string | null>(null);
  const [githubError, setGithubError] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const githubReqIdRef = useRef(0);
  const leetcodeReqIdRef = useRef(0);

  const [leetcodeUsername, setLeetcodeUsername] = useState<string>(() =>
    getInitialLeetcodeUsername(initialShare.leetcodeUsername),
  );
  const [leetcodeProfile, setLeetcodeProfile] = useState<LeetCodeProfile | null>(null);
  const [isLoadingLeetcode, setIsLoadingLeetcode] = useState(false);
  const [leetcodeError, setLeetcodeError] = useState<string | null>(null);

  const [linkedinProfile, setLinkedinProfile] = useState<LinkedInProfile | null>(() =>
    getInitialLinkedIn(initialShare.linkedinPatch),
  );
  const [resumeProfile, setResumeProfile] = useState<ResumeProfile>(() =>
    getInitialResume(initialShare.resumePatch),
  );

  // Dynamically derive 3D skill dials from live GitHub repos + optional LeetCode & LinkedIn
  const derivedSkills = useMemo(
    () =>
      buildSkillsFromProfiles({
        githubUsername: profile.username,
        githubRepos: rawGithubRepos,
        leetcode: leetcodeProfile,
        linkedin: linkedinProfile,
        fallbackSkills: PORTFOLIO_SKILLS,
        maxSkills: 8,
      }),
    [profile.username, rawGithubRepos, leetcodeProfile, linkedinProfile],
  );

  // Sync Tailwind v4 class-based dark mode and body state attributes for accessibility/testing
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    document.body.dataset.theme = theme;
    document.body.dataset.skillsOpen = String(skillsOpen);
    document.body.dataset.cameraPreset = preset;
    document.body.dataset.audio = audioEnabled ? 'on' : 'muted';
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // ignore
    }
  }, [theme, skillsOpen, preset, audioEnabled]);

  // Mount Three.js scene exactly once outside React UI re-renders
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const audio = new AmbientAudioEngine();
    audioRef.current = audio;

    const engine = new PortfolioScene({
      container,
      initialTheme: theme,
      skills: PORTFOLIO_SKILLS,
      projects: FALLBACK_PROJECTS,
      initialPortraitUrl: customPortraitUrl || DEFAULT_PORTRAIT_PATH,
      initialName: linkedinProfile?.fullName || FALLBACK_PROFILE.name,
      callbacks: {
        onSelect: (item) => {
          setResumeOpen(false);
          setSyncPanelOpen(false);
          setSelectedItem(item);
          if (item?.type === 'project') {
            setPreset('focus-project');
            audioRef.current?.playChime(587.33, 0.04, 0.28);
          } else if (item?.type === 'skill') {
            setPreset('focus-skill');
            setSkillsOpen(true);
            audioRef.current?.playChime(659.25, 0.04, 0.25);
          }
        },
        onSkillsToggle: (open) => {
          setResumeOpen(false);
          setSkillsOpen(open);
          setPreset(open ? 'skills' : 'overview');
          if (!open) setSelectedItem(null);
          audioRef.current?.playChime(open ? 523.25 : 349.23, 0.045, 0.3);
        },
        onOpenProfileTab: (tab) => {
          setResumeOpen(false);
          setSelectedItem(null);
          if (!isVisitorMode) {
            setSyncTabRequest((prev) => ({ tab, nonce: prev.nonce + 1 }));
            setSyncPanelOpen(true);
          }
          audioRef.current?.playChime(587.33, 0.04, 0.25);
        },
        onOpenWorkstation: (station: WorkstationKind) => {
          setSyncPanelOpen(false);
          if (station === 'resume') {
            setSelectedItem(null);
            setResumeOpen(true);
            audioRef.current?.playChime(659.25, 0.04, 0.26);
          } else {
            setResumeOpen(false);
            const firstProject = projectsRef.current[0];
            if (firstProject) {
              setSkillsOpen(false);
              setSelectedItem({ type: 'project', data: firstProject });
              audioRef.current?.playChime(587.33, 0.04, 0.26);
            }
          }
        },
        onDismissOverlays: () => {
          setSyncPanelOpen(false);
          setSelectedItem(null);
          setResumeOpen(false);
        },
        onHoverSound: () => {
          audioRef.current?.playChime(440, 0.015, 0.09);
        },
        onContextLost: (lost) => {
          setContextLost(lost);
        },
        onStatsChange: (stats) => {
          setHoveredLabel(stats.hoveredLabel);
          setPreset(stats.preset);
        },
      },
    });
    sceneRef.current = engine;

    return () => {
      engine.dispose();
      sceneRef.current = null;
      audio.dispose();
      audioRef.current = null;
    };
    // Intentionally mounted once so HUD updates never tear down the WebGL context
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push theme updates into the running 3D engine smoothly
  useEffect(() => {
    sceneRef.current?.setTheme(theme);
  }, [theme]);

  // Push updated project array into 3D floating cards
  useEffect(() => {
    sceneRef.current?.setProjects(projects);
  }, [projects]);

  // Push live GitHub/LeetCode/LinkedIn derived skills into the 3D medallions
  useEffect(() => {
    sceneRef.current?.setSkills(derivedSkills);
  }, [derivedSkills]);

  // Push live LeetCode & LinkedIn stats directly onto the 3D hardware consoles
  useEffect(() => {
    sceneRef.current?.setExternalProfiles(leetcodeProfile, linkedinProfile);
  }, [leetcodeProfile, linkedinProfile]);

  // Keep 3D portrait monolith synced with custom upload, GitHub user avatar, or generated CSE portrait
  useEffect(() => {
    const activeUrl =
      customPortraitUrl ||
      (profile.isLive && profile.username.toLowerCase() !== DEFAULT_GITHUB_USERNAME && profile.avatarUrl
        ? profile.avatarUrl
        : DEFAULT_PORTRAIT_PATH);
    const activeName =
      resumeProfile.fullName?.trim() || linkedinProfile?.fullName || profile.name;
    sceneRef.current?.setPortrait(activeUrl, activeName, DEFAULT_PORTRAIT_PATH);
  }, [
    customPortraitUrl,
    profile.avatarUrl,
    profile.name,
    profile.isLive,
    profile.username,
    linkedinProfile?.fullName,
    resumeProfile.fullName,
  ]);

  const showTempNotice = useCallback((message: string, autoClearMs = 3600) => {
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setGithubNotice(message);
    if (autoClearMs > 0) {
      noticeTimerRef.current = window.setTimeout(() => {
        setGithubNotice(null);
        noticeTimerRef.current = null;
      }, autoClearMs);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const loadGithub = useCallback(
    async (rawUser: string, options?: { sortBy?: RepoSortMode; forceRefresh?: boolean }) => {
      const cleaned = sanitizeGitHubUsername(rawUser);
      if (!cleaned) {
        setGithubError('Please enter a valid GitHub username.');
        showTempNotice('Please enter a valid GitHub username.', 0);
        return;
      }

      const activeSort = options?.sortBy ?? sortMode;
      const forceRefresh = options?.forceRefresh ?? false;
      const reqId = ++githubReqIdRef.current;

      setIsLoadingGithub(true);
      setGithubNotice(null);
      setGithubError(null);
      const result = await fetchGitHubPortfolio(cleaned, {
        sortBy: activeSort,
        forceRefresh,
        maxCount: 6,
      });
      if (reqId !== githubReqIdRef.current) return; // Ignore stale out-of-order response
      setIsLoadingGithub(false);

      setGithubUsername(cleaned);
      setProfile(result.profile);
      setProjects(result.projects);
      setRawGithubRepos(result.rawRepos);
      setSelectedItem(null);
      sceneRef.current?.setSelectedItem(null);

      if (result.errorMessage) {
        setGithubError(result.errorMessage);
        showTempNotice(result.errorMessage, 5500);
      } else {
        try {
          localStorage.setItem(STORAGE_KEYS.githubUser, cleaned);
        } catch {
          // ignore
        }
        if (forceRefresh) {
          showTempNotice(
            `Synced ${result.projects.length} projects & skills from @${result.profile.username}.`,
            3800,
          );
        }
        audioRef.current?.playChime(523.25, 0.035, 0.25);
      }
    },
    [sortMode, showTempNotice],
  );

  const loadLeetcode = useCallback(
    async (rawUser: string, forceRefresh = true) => {
      const cleaned = sanitizeLeetCodeUsername(rawUser);
      if (!cleaned) {
        setLeetcodeError('Please enter a valid LeetCode username.');
        return;
      }
      const reqId = ++leetcodeReqIdRef.current;
      setIsLoadingLeetcode(true);
      setLeetcodeError(null);
      const result = await fetchLeetCodeProfile(cleaned, { forceRefresh });
      if (reqId !== leetcodeReqIdRef.current) return; // Ignore stale response
      setIsLoadingLeetcode(false);

      if (result.errorMessage || !result.profile) {
        setLeetcodeError(result.errorMessage || 'Could not sync LeetCode profile.');
        return;
      }

      setLeetcodeUsername(result.profile.username);
      setLeetcodeProfile(result.profile);
      try {
        localStorage.setItem(STORAGE_KEYS.leetcodeUser, result.profile.username);
      } catch {
        // ignore
      }
      if (forceRefresh) {
        showTempNotice(
          `Synced LeetCode stats (${result.profile.totalSolved} solved) for @${result.profile.username}.`,
          3800,
        );
      }
      audioRef.current?.playChime(587.33, 0.035, 0.24);
    },
    [showTempNotice],
  );

  const handleClearLeetcode = useCallback(() => {
    setLeetcodeUsername('');
    setLeetcodeProfile(null);
    setLeetcodeError(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.leetcodeUser);
    } catch {
      // ignore
    }
    showTempNotice('Disconnected LeetCode profile.', 2600);
  }, [showTempNotice]);

  const handleSaveLinkedin = useCallback(
    (next: LinkedInProfile) => {
      setLinkedinProfile(next);
      saveLinkedInProfile(next);
      showTempNotice(
        next.skills.length > 0
          ? `Synced LinkedIn profile & ${next.skills.length} skills.`
          : 'Saved LinkedIn profile link.',
        3000,
      );
      audioRef.current?.playChime(659.25, 0.035, 0.24);
    },
    [showTempNotice],
  );

  const handleClearLinkedin = useCallback(() => {
    setLinkedinProfile(null);
    saveLinkedInProfile(null);
    showTempNotice('Cleared LinkedIn profile.', 2600);
  }, [showTempNotice]);

  const handleChangeSort = useCallback(
    (nextSort: RepoSortMode) => {
      if (nextSort === sortMode) return;
      setSortMode(nextSort);
      void loadGithub(githubUsername, { sortBy: nextSort, forceRefresh: false });
    },
    [sortMode, githubUsername, loadGithub],
  );

  const handleFocusProjectFromStrip = useCallback((project: PortfolioProject) => {
    setSkillsOpen(false);
    setPreset('focus-project');
    const selection: SelectedItem = { type: 'project', data: project };
    setSelectedItem(selection);
    sceneRef.current?.setSkillsOpen(false, false);
    sceneRef.current?.setSelectedItem(selection);
    audioRef.current?.playChime(587.33, 0.04, 0.28);
  }, []);

  const handleUploadPortrait = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) {
        showTempNotice('Please select an image file (JPG, PNG, or WebP).', 3500);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setCustomPortraitUrl(reader.result);
          try {
            localStorage.setItem(STORAGE_KEYS.customPortrait, reader.result);
          } catch {
            // large images skip localStorage persistence gracefully
          }
          showTempNotice('Updated 3D portrait photo.', 2800);
          audioRef.current?.playChime(659.25, 0.035, 0.25);
        }
      };
      reader.readAsDataURL(file);
    },
    [showTempNotice],
  );

  // Auto-populate GitHub projects/skills and any saved LeetCode profile on boot
  useEffect(() => {
    void loadGithub(githubUsername, { sortBy: sortMode, forceRefresh: false });
    if (leetcodeUsername) {
      void loadLeetcode(leetcodeUsername, false);
    }
    // Run once on initial boot
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveResume = useCallback(
    (next: ResumeProfile) => {
      setResumeProfile(next);
      saveResumeProfile(next);
      showTempNotice('Saved About, Education & Resume profile.', 3000);
      audioRef.current?.playChime(659.25, 0.035, 0.24);
    },
    [showTempNotice],
  );

  const handleResetResume = useCallback(() => {
    saveResumeProfile(null);
    setResumeProfile(loadSavedResumeProfile());
    showTempNotice('Restored default CSE resume template.', 2600);
  }, [showTempNotice]);

  const handleCopyShareLink = useCallback(async () => {
    const shareUrl = buildPortfolioShareUrl(window.location.href, {
      githubUsername,
      leetcodeUsername,
      linkedin: linkedinProfile,
      resume: resumeProfile,
      theme,
      visitorView: true,
    });
    try {
      await navigator.clipboard.writeText(shareUrl);
      showTempNotice('Copied locked recruiter share link to clipboard!', 4200);
      audioRef.current?.playChime(659.25, 0.035, 0.25);
    } catch {
      window.history.replaceState(null, '', shareUrl);
      showTempNotice('Updated address bar with your shareable recruiter link.', 4800);
    }
  }, [githubUsername, leetcodeUsername, linkedinProfile, resumeProfile, theme, showTempNotice]);

  const handleSelectOverview = useCallback(() => {
    setSkillsOpen(false);
    setSelectedItem(null);
    setResumeOpen(false);
    setPreset('overview');
    sceneRef.current?.setSkillsOpen(false, false);
    sceneRef.current?.applyPreset('overview');
  }, []);

  const handleToggleSkills = useCallback(() => {
    setResumeOpen(false);
    setSkillsOpen((prev) => {
      const next = !prev;
      setSelectedItem(null);
      setPreset(next ? 'skills' : 'overview');
      sceneRef.current?.setSkillsOpen(next, true);
      audioRef.current?.playChime(next ? 523.25 : 349.23, 0.045, 0.3);
      return next;
    });
  }, []);

  const handleSelectProjects = useCallback(() => {
    setSkillsOpen(false);
    setSelectedItem(null);
    setResumeOpen(false);
    setPreset('projects');
    sceneRef.current?.setSkillsOpen(false, false);
    sceneRef.current?.applyPreset('projects');
  }, []);

  const handleToggleResume = useCallback(() => {
    setResumeOpen((prev) => {
      const next = !prev;
      if (next) {
        setSelectedItem(null);
        setSyncPanelOpen(false);
        setSkillsOpen(false);
        sceneRef.current?.setSkillsOpen(false, false);
        sceneRef.current?.focusWorkstation('resume');
        audioRef.current?.playChime(659.25, 0.04, 0.26);
      } else {
        setPreset('overview');
        sceneRef.current?.applyPreset('overview');
      }
      return next;
    });
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      audioRef.current?.playThemeShift(next === 'dark');
      return next;
    });
  }, []);

  const handleToggleAudio = useCallback(() => {
    setAudioEnabled((prev) => {
      const next = !prev;
      audioRef.current?.setEnabled(next);
      if (next) audioRef.current?.playChime(440, 0.035, 0.28);
      return next;
    });
  }, []);

  const handleCloseInspector = useCallback(() => {
    setSelectedItem(null);
    const nextPreset: CameraPreset = skillsOpen ? 'skills' : 'overview';
    setPreset(nextPreset);
    sceneRef.current?.setSelectedItem(null);
    sceneRef.current?.applyPreset(nextPreset);
  }, [skillsOpen]);

  const handleCloseResume = useCallback(() => {
    setResumeOpen(false);
    const nextPreset: CameraPreset = skillsOpen ? 'skills' : 'overview';
    setPreset(nextPreset);
    sceneRef.current?.applyPreset(nextPreset);
  }, [skillsOpen]);

  const handleCloseSyncPanel = useCallback(() => {
    setSyncPanelOpen(false);
    setGithubError(null);
    setLeetcodeError(null);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const nextPreset: CameraPreset = skillsOpen ? 'skills' : 'overview';
    setPreset(nextPreset);
    sceneRef.current?.applyPreset(nextPreset);
  }, [skillsOpen]);

  // Global keyboard shortcuts (Escape ALWAYS works even inside inputs; H/R outside inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        // Cancel any pending loading spinners cleanly so user is never trapped
        githubReqIdRef.current++;
        leetcodeReqIdRef.current++;
        setIsLoadingGithub(false);
        setIsLoadingLeetcode(false);
        setGithubNotice(null);
        setGithubError(null);
        setLeetcodeError(null);

        if (selectedItem) {
          handleCloseInspector();
        } else if (resumeOpen) {
          handleCloseResume();
        } else if (syncPanelOpen) {
          handleCloseSyncPanel();
        } else if (skillsOpen) {
          handleSelectOverview();
        } else {
          sceneRef.current?.applyPreset('overview');
        }
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'r' || e.key === 'R') {
        handleSelectOverview();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedItem,
    resumeOpen,
    syncPanelOpen,
    skillsOpen,
    handleCloseInspector,
    handleCloseResume,
    handleCloseSyncPanel,
    handleSelectOverview,
  ]);

  const syncedAccountsCount =
    (profile.isLive ? 1 : 0) + (leetcodeProfile ? 1 : 0) + (linkedinProfile ? 1 : 0);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#e9e5dd] text-zinc-900 dark:bg-[#0d1117] dark:text-slate-100">
      {/* Isolated WebGL canvas mount outside React HUD re-renders */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 h-full w-full"
        aria-label="Interactive 3D portfolio scene"
      />

      {contextLost && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0d1117]/90 p-6 text-center text-slate-200">
          <div className="max-w-sm space-y-2">
            <h2 className="font-display text-xl font-semibold">3D context paused</h2>
            <p className="text-sm text-slate-400">
              WebGL was interrupted by the browser. Reload the page to restore the interactive studio.
            </p>
          </div>
        </div>
      )}

      <TopBrand
        profile={profile}
        totalStars={sumProjectStars(projects)}
        hoveredLabel={hoveredLabel}
        skillsOpen={skillsOpen}
        leetcodeProfile={leetcodeProfile}
        linkedinProfile={linkedinProfile}
        resumeProfile={resumeProfile}
        onOpenResume={() => {
          setSelectedItem(null);
          setSyncPanelOpen(false);
          setResumeOpen(true);
          sceneRef.current?.focusWorkstation('resume');
        }}
        showExitVisitorPreview={visitorPreviewOverride && !initialShare.visitorView}
        onExitVisitorPreview={() => setVisitorPreviewOverride(false)}
      />

      {!isVisitorMode && (
        <ProfileSyncPanel
          open={syncPanelOpen}
          onClose={handleCloseSyncPanel}
          githubUsername={githubUsername}
          githubProfile={profile}
          githubSkillCount={derivedSkills.filter((s) => s.source === 'github').length}
          isLoadingGithub={isLoadingGithub}
          githubError={githubError}
          onSyncGithub={(user) => void loadGithub(user, { forceRefresh: true })}
          leetcodeUsername={leetcodeUsername}
          leetcodeProfile={leetcodeProfile}
          isLoadingLeetcode={isLoadingLeetcode}
          leetcodeError={leetcodeError}
          onSyncLeetcode={(user) => void loadLeetcode(user, true)}
          onClearLeetcode={handleClearLeetcode}
          linkedinProfile={linkedinProfile}
          onSaveLinkedin={handleSaveLinkedin}
          onClearLinkedin={handleClearLinkedin}
          resumeProfile={resumeProfile}
          onSaveResume={handleSaveResume}
          onResetResume={handleResetResume}
          onCopyShareLink={() => void handleCopyShareLink()}
          onEnterVisitorPreview={() => {
            setSyncPanelOpen(false);
            setVisitorPreviewOverride(true);
          }}
          initialTab={syncTabRequest.tab}
          tabRequestNonce={syncTabRequest.nonce}
        />
      )}

      <ResumeDrawer
        open={resumeOpen}
        onClose={handleCloseResume}
        resume={resumeProfile}
        githubProfile={profile}
        totalStars={sumProjectStars(projects)}
        leetcodeProfile={leetcodeProfile}
        linkedinProfile={linkedinProfile}
        visitorMode={isVisitorMode}
        onOpenEditor={() => {
          setResumeOpen(false);
          setSyncTabRequest((prev) => ({ tab: 'resume', nonce: prev.nonce + 1 }));
          setSyncPanelOpen(true);
        }}
        onCopyShareLink={() => void handleCopyShareLink()}
      />

      <DetailInspector item={selectedItem} onClose={handleCloseInspector} />

      <ControlDock
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
        preset={preset}
        skillsOpen={skillsOpen}
        resumeOpen={resumeOpen}
        onSelectOverview={handleSelectOverview}
        onToggleSkills={handleToggleSkills}
        onSelectProjects={handleSelectProjects}
        onToggleResume={handleToggleResume}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
        onResetCamera={handleSelectOverview}
        githubUsername={githubUsername}
        isLoadingGithub={isLoadingGithub}
        githubNotice={githubNotice}
        onDismissNotice={() => setGithubNotice(null)}
        onLoadGithubUser={(user) => void loadGithub(user, { forceRefresh: true })}
        onUploadPortrait={handleUploadPortrait}
        syncPanelOpen={syncPanelOpen}
        onToggleSyncPanel={() => (syncPanelOpen ? handleCloseSyncPanel() : setSyncPanelOpen(true))}
        syncedAccountsCount={syncedAccountsCount}
        visitorMode={isVisitorMode}
        topSlot={
          <ProjectStrip
            visible={preset === 'projects' || preset === 'focus-project'}
            projects={projects}
            selectedProjectId={selectedItem?.type === 'project' ? selectedItem.data.id : null}
            sortMode={sortMode}
            onChangeSort={handleChangeSort}
            onFocusProject={handleFocusProjectFromStrip}
          />
        }
      />
    </main>
  );
}
