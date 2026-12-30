import { PortfolioProfile, PortfolioProject, ResumeProfile } from '../types/portfolio';

export const DEFAULT_GITHUB_USERNAME = 'mrdoob';
export const DEFAULT_PORTRAIT_PATH = '/src/assets/images/cse_developer_portrait_1798635792450.jpg';

export const FALLBACK_PROFILE: PortfolioProfile = {
  username: 'studio-showcase',
  name: 'Arjun Mehta',
  bio: 'Computer Science & Engineering student building interactive 3D graphics, systems tools, and full-stack web apps.',
  location: 'B.Tech CSE',
  company: 'Engineering Portfolio',
  publicRepos: 42,
  followers: 1280,
  htmlUrl: 'https://github.com/mrdoob',
  avatarUrl: DEFAULT_PORTRAIT_PATH,
  isLive: false,
};

export const DEFAULT_RESUME_PROFILE: ResumeProfile = {
  fullName: 'Arjun Mehta',
  headline: 'Computer Science & Engineering · Graphics, Systems & Full-Stack',
  email: '',
  location: 'Pune, India',
  university: 'Pune Institute of Computer Technology (PICT)',
  degree: 'B.E. Computer Engineering',
  graduationYear: '2026',
  gpa: '9.1 / 10 CGPA',
  about:
    'Undergraduate Computer Science & Engineering builder focused on real-time 3D web graphics, low-latency networked services, and developer tooling.',
  experiences: [
    {
      role: 'Software Engineering Intern',
      org: 'Systems & Cloud Lab',
      period: 'Summer 2025',
      impact: 'Built TypeScript telemetry pipelines and reduced dashboard render latency by 38%.',
    },
    {
      role: 'Undergraduate Research Assistant',
      org: 'Graphics & Simulation Group',
      period: '2024 — Present',
      impact: 'Implemented WebGL shader tooling and automated benchmark harnesses in C++ and Python.',
    },
  ],
  achievements: [
    'Finalist — Smart India Hackathon (Systems Track)',
    'Top 8% Global Contest Rating in Competitive Programming',
    'Open-source contributor to WebGL & visualization utilities',
  ],
  coursework: [
    'Data Structures & Algorithms',
    'Operating Systems',
    'Computer Networks',
    'Database Management Systems',
    'Computer Graphics',
    'Distributed Systems',
  ],
  resumeUrl: '',
  updatedAt: 0,
};

export const FALLBACK_PROJECTS: PortfolioProject[] = [
  {
    id: 'fallback-1',
    name: 'atelier-webgl-core',
    displayName: 'Atelier WebGL Core',
    description:
      'Lightweight PBR rendering harness with RoomEnvironment presets, damped camera rigs, and software-WebGL pacing.',
    language: 'TypeScript',
    languageColor: '#3178c6',
    stars: 412,
    forks: 58,
    updatedAt: '2026-11-18T10:00:00Z',
    htmlUrl: 'https://github.com/mrdoob/three.js',
    homepage: null,
    topics: ['webgl', 'threejs', 'pbr', 'renderer'],
    accentColor: '#e09a48',
  },
  {
    id: 'fallback-2',
    name: 'pathfinder-graph-lab',
    displayName: 'Pathfinder Graph Lab',
    description:
      'Interactive visualizer benchmarking A*, Dijkstra, and bidirectional search on weighted grid topologies.',
    language: 'C++',
    languageColor: '#ec4899',
    stars: 289,
    forks: 34,
    updatedAt: '2026-10-04T15:30:00Z',
    htmlUrl: 'https://github.com/mrdoob/stats.js',
    homepage: null,
    topics: ['algorithms', 'graphs', 'cpp'],
    accentColor: '#4f96e8',
  },
  {
    id: 'fallback-3',
    name: 'lumina-shader-pack',
    displayName: 'Lumina Shader Pack',
    description:
      'Procedural GLSL collection featuring volumetric spotlight cones, brushed metal grain, and subtle horizon haze.',
    language: 'GLSL',
    languageColor: '#5686a5',
    stars: 534,
    forks: 71,
    updatedAt: '2026-09-22T08:15:00Z',
    htmlUrl: 'https://github.com/mrdoob/texgen.js',
    homepage: null,
    topics: ['glsl', 'shaders', 'lighting'],
    accentColor: '#a78bfa',
  },
  {
    id: 'fallback-4',
    name: 'forma-proc-mesh',
    displayName: 'Forma Proc Mesh',
    description:
      'Parametric lathe and beveled extrusion builders for architectural plinths, anodized enclosures, and hardware plates.',
    language: 'JavaScript',
    languageColor: '#f1e05a',
    stars: 198,
    forks: 22,
    updatedAt: '2026-08-30T19:45:00Z',
    htmlUrl: 'https://github.com/mrdoob/frame.js',
    homepage: null,
    topics: ['procedural', 'geometry', 'cad'],
    accentColor: '#34d399',
  },
  {
    id: 'fallback-5',
    name: 'net-packet-inspector',
    displayName: 'Net Packet Inspector',
    description:
      'Lightweight TCP/HTTP traffic analyzer with live latency histograms and protocol frame breakdown.',
    language: 'Python',
    languageColor: '#22c55e',
    stars: 164,
    forks: 19,
    updatedAt: '2026-07-12T12:00:00Z',
    htmlUrl: 'https://github.com/mrdoob/three.js',
    homepage: null,
    topics: ['networks', 'python', 'systems'],
    accentColor: '#fbbf24',
  },
  {
    id: 'fallback-6',
    name: 'canvas-plate-ui',
    displayName: 'Canvas Plate UI',
    description:
      'High-DPI procedural CanvasTexture layout renderer for crisp engineering spec plates and radial dial markings.',
    language: 'TypeScript',
    languageColor: '#3178c6',
    stars: 247,
    forks: 29,
    updatedAt: '2026-06-28T09:20:00Z',
    htmlUrl: 'https://github.com/mrdoob/three.js',
    homepage: null,
    topics: ['canvas', 'typography', 'textures'],
    accentColor: '#f472b6',
  },
];
