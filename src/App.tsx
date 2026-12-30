import { useEffect, useRef, useState, useCallback } from 'react';
import {
  CameraPreset,
  PortfolioProfile,
  PortfolioProject,
  RepoSortMode,
  SelectedItem,
  ThemeMode,
} from './types/portfolio';
import { PORTFOLIO_SKILLS } from './data/skills';
import {
  DEFAULT_GITHUB_USERNAME,
  DEFAULT_PORTRAIT_PATH,
  FALLBACK_PROFILE,
  FALLBACK_PROJECTS,
} from './data/fallbackPortfolio';
import {
  fetchGitHubPortfolio,
  sanitizeGitHubUsername,
  sumProjectStars,
} from './utils/github';
import { AmbientAudioEngine } from './utils/audioEngine';
import { PortfolioScene } from './three/PortfolioScene';
import { TopBrand } from './components/TopBrand';
import { ControlDock } from './components/ControlDock';
import { ProjectStrip } from './components/ProjectStrip';
import { DetailInspector } from './components/DetailInspector';

const STORAGE_KEYS = {
  theme: 'atelier_3d_theme',
  githubUser: 'atelier_3d_github_user',
  customPortrait: 'atelier_3d_custom_portrait',
};

function getInitialCustomPortrait(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.customPortrait) || '';
  } catch {
    return '';
  }
}

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage failures
  }
  return 'dark';
}

function getInitialUsername(): string {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const paramUser = sanitizeGitHubUsername(params.get('user') || '');
    if (paramUser) return paramUser;
  }
  try {
    const saved = sanitizeGitHubUsername(localStorage.getItem(STORAGE_KEYS.githubUser) || '');
    if (saved) return saved;
  } catch {
    // ignore storage failures
  }
  return DEFAULT_GITHUB_USERNAME;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<PortfolioScene | null>(null);
  const audioRef = useRef<AmbientAudioEngine | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const [preset, setPreset] = useState<CameraPreset>('overview');
  const [selectedItem, setSelectedItem] = useState<SelectedItem>(null);
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const [githubUsername, setGithubUsername] = useState<string>(getInitialUsername);
  const [customPortraitUrl, setCustomPortraitUrl] = useState<string>(getInitialCustomPortrait);
  const [sortMode, setSortMode] = useState<RepoSortMode>('stars');
  const [profile, setProfile] = useState<PortfolioProfile>(FALLBACK_PROFILE);
  const [projects, setProjects] = useState<PortfolioProject[]>(FALLBACK_PROJECTS);
  const [isLoadingGithub, setIsLoadingGithub] = useState(false);
  const [githubNotice, setGithubNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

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
      initialName: FALLBACK_PROFILE.name,
      callbacks: {
        onSelect: (item) => {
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
          setSkillsOpen(open);
          setPreset(open ? 'skills' : 'overview');
          if (!open) setSelectedItem(null);
          audioRef.current?.playChime(open ? 523.25 : 349.23, 0.045, 0.3);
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

  // Keep 3D portrait monolith synced with custom upload, GitHub user avatar, or generated CSE portrait
  useEffect(() => {
    const activeUrl =
      customPortraitUrl ||
      (profile.isLive && profile.username.toLowerCase() !== DEFAULT_GITHUB_USERNAME && profile.avatarUrl
        ? profile.avatarUrl
        : DEFAULT_PORTRAIT_PATH);
    sceneRef.current?.setPortrait(activeUrl, profile.name, DEFAULT_PORTRAIT_PATH);
  }, [customPortraitUrl, profile.avatarUrl, profile.name, profile.isLive, profile.username]);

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
        showTempNotice('Please enter a valid GitHub username.', 0);
        return;
      }

      const activeSort = options?.sortBy ?? sortMode;
      const forceRefresh = options?.forceRefresh ?? false;

      setIsLoadingGithub(true);
      setGithubNotice(null);
      const result = await fetchGitHubPortfolio(cleaned, {
        sortBy: activeSort,
        forceRefresh,
        maxCount: 6,
      });
      setIsLoadingGithub(false);

      setGithubUsername(cleaned);
      setProfile(result.profile);
      setProjects(result.projects);
      setSelectedItem(null);
      sceneRef.current?.setSelectedItem(null);

      if (result.errorMessage) {
        showTempNotice(result.errorMessage, 0);
      } else {
        try {
          localStorage.setItem(STORAGE_KEYS.githubUser, cleaned);
        } catch {
          // ignore
        }
        if (forceRefresh) {
          showTempNotice(
            `Synced ${result.projects.length} public repositories from @${result.profile.username}.`,
            3800,
          );
        }
        audioRef.current?.playChime(523.25, 0.035, 0.25);
      }
    },
    [sortMode, showTempNotice],
  );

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

  // Auto-populate GitHub projects on initial mount
  useEffect(() => {
    void loadGithub(githubUsername, { sortBy: sortMode, forceRefresh: false });
    // Run once on initial boot
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectOverview = useCallback(() => {
    setSkillsOpen(false);
    setSelectedItem(null);
    setPreset('overview');
    sceneRef.current?.setSkillsOpen(false, false);
    sceneRef.current?.applyPreset('overview');
  }, []);

  const handleToggleSkills = useCallback(() => {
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
    setPreset('projects');
    sceneRef.current?.setSkillsOpen(false, false);
    sceneRef.current?.applyPreset('projects');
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

  // Global keyboard shortcuts (H: toggle controls, Escape: close inspector, R: reset camera)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape' && selectedItem) {
        handleCloseInspector();
      } else if (e.key === 'r' || e.key === 'R') {
        handleSelectOverview();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedItem, handleCloseInspector, handleSelectOverview]);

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
      />

      <DetailInspector item={selectedItem} onClose={handleCloseInspector} />

      <ControlDock
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
        preset={preset}
        skillsOpen={skillsOpen}
        onSelectOverview={handleSelectOverview}
        onToggleSkills={handleToggleSkills}
        onSelectProjects={handleSelectProjects}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
        onResetCamera={handleSelectOverview}
        githubUsername={githubUsername}
        isLoadingGithub={isLoadingGithub}
        githubNotice={githubNotice}
        onLoadGithubUser={(user) => void loadGithub(user, { forceRefresh: true })}
        onUploadPortrait={handleUploadPortrait}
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
