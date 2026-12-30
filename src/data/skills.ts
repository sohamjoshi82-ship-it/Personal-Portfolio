import { SkillItem } from '../types/portfolio';

export const PORTFOLIO_SKILLS: SkillItem[] = [
  {
    id: 'dsa',
    name: 'Data Structures & Algorithms',
    shortLabel: 'DSA',
    category: 'Core CSE',
    years: '4 years',
    summary:
      'Graph traversal, dynamic programming, trees, spatial indexing, and asymptotic complexity analysis for real-time systems.',
    tools: ['Graphs', 'DP', 'Trees', 'Heaps', 'Big-O'],
    color: '#e09a48',
  },
  {
    id: 'cpp',
    name: 'C++ & Systems Design',
    shortLabel: 'C++',
    category: 'Systems',
    years: '3 years',
    summary:
      'Memory-aware programming, OOP architecture, multithreading, OS fundamentals, and high-throughput algorithmic solvers.',
    tools: ['C++20', 'STL', 'OS Concepts', 'Concurrency'],
    color: '#4f96e8',
  },
  {
    id: 'threejs',
    name: 'Three.js & 3D Graphics',
    shortLabel: 'Three.js',
    category: 'Graphics',
    years: '3 years',
    summary:
      'Procedural CAD-style geometry, PBR lighting rigs, GLSL shaders, damped camera orbits, and interactive WebGL canvases.',
    tools: ['Three.js', 'WebGL2', 'GLSL', 'Linear Algebra'],
    color: '#38bdf8',
  },
  {
    id: 'python-ml',
    name: 'Python & Machine Learning',
    shortLabel: 'Python',
    category: 'AI & Data',
    years: '3 years',
    summary:
      'Data pipelines, statistical modeling, neural network fundamentals, computer vision scripts, and rapid prototyping.',
    tools: ['Python', 'NumPy', 'PyTorch', 'Scikit-Learn'],
    color: '#34d399',
  },
  {
    id: 'typescript',
    name: 'TypeScript',
    shortLabel: 'TypeScript',
    category: 'Languages',
    years: '3 years',
    summary:
      'End-to-end strict typing, modular API clients, deterministic pure-logic testing, and scalable web architectures.',
    tools: ['TypeScript', 'Node.js', 'ESNext', 'node:test'],
    color: '#60a5fa',
  },
  {
    id: 'react',
    name: 'React & Frontend Craft',
    shortLabel: 'React',
    category: 'Web',
    years: '3 years',
    summary:
      'Accessible dual-theme interfaces decoupling high-frequency rendering loops from responsive semantic DOM overlays.',
    tools: ['React 19', 'Tailwind CSS', 'Vite', 'ARIA'],
    color: '#a78bfa',
  },
  {
    id: 'databases',
    name: 'Databases & SQL',
    shortLabel: 'SQL',
    category: 'Backend',
    years: '3 years',
    summary:
      'Relational schema normalization, indexing, ACID transactions, query optimization, and document data modeling.',
    tools: ['PostgreSQL', 'SQL', 'Prisma', 'Redis'],
    color: '#f472b6',
  },
  {
    id: 'networks',
    name: 'Computer Networks & APIs',
    shortLabel: 'Networks',
    category: 'Infrastructure',
    years: '2 years',
    summary:
      'HTTP/REST protocols, TCP/IP fundamentals, WebSockets, caching strategies, and resilient service integration.',
    tools: ['REST APIs', 'TCP/IP', 'Express', 'Git'],
    color: '#fb923c',
  },
];
