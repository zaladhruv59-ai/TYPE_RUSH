import type { NewsCategory, PracticeDifficulty, TypingChallenge } from '../types/game';

export const NEWS_CATEGORIES: NewsCategory[] = [
  'World News',
  'Technology',
  'Artificial Intelligence',
  'Sports',
  'Science',
  'Business',
  'Entertainment',
];

export const PRACTICE_PARAGRAPHS: TypingChallenge[] = [
  {
    id: 'prac-beg-1',
    title: 'Circuit Warmup Lap',
    category: 'Practice',
    difficulty: 'beginner',
    source: 'TYPE RUSH Training Library',
    publishedAt: '2026-01-15',
    isLiveNews: false,
    text: 'Keep your eyes on the road ahead and type each word with calm rhythm. Smooth hands build real speed on every straightaway. Accuracy keeps your engine pulling strong through the corners while careless mistakes slow your car down.',
  },
  {
    id: 'prac-beg-2',
    title: 'Pit Lane Focus',
    category: 'Practice',
    difficulty: 'beginner',
    source: 'TYPE RUSH Training Library',
    publishedAt: '2026-01-18',
    isLiveNews: false,
    text: 'Every champion driver starts by learning the racing line one turn at a time. Press each key cleanly and stay relaxed at the wheel. When your typing stays steady, your lap times drop and your confidence grows with every finish.',
  },
  {
    id: 'prac-int-1',
    title: 'Telemetry & Braking Points',
    category: 'Practice',
    difficulty: 'intermediate',
    source: 'TYPE RUSH Training Library',
    publishedAt: '2026-02-02',
    isLiveNews: false,
    text: 'Modern motorsport relies on precise telemetry data collected from hundreds of chassis sensors each second. Engineers monitor tire temperatures, brake pressure, and aerodynamic downforce to shave tenths of a second off every qualifying lap across demanding international circuits.',
  },
  {
    id: 'prac-int-2',
    title: 'Grand Prix Strategy',
    category: 'Practice',
    difficulty: 'intermediate',
    source: 'TYPE RUSH Training Library',
    publishedAt: '2026-02-11',
    isLiveNews: false,
    text: 'Winning an endurance race requires far more than raw straight-line velocity. Drivers must balance tire degradation, fuel efficiency, and clean overtaking moves through heavy traffic while maintaining razor-sharp focus from the opening lights to the checkered flag.',
  },
  {
    id: 'prac-adv-1',
    title: 'Aerodynamic Ground Effect',
    category: 'Practice',
    difficulty: 'advanced',
    source: 'TYPE RUSH Training Library',
    publishedAt: '2026-03-04',
    isLiveNews: false,
    text: 'Underbody Venturi tunnels accelerate airflow beneath contemporary prototype racers, generating extraordinary suction without excessive drag penalties. When chassis engineers calibrate suspension stiffness and ride-height windows accurately, drivers carry astonishing velocity through sweeping high-speed chicanes.',
  },
  {
    id: 'prac-adv-2',
    title: 'Hybrid Powertrain Architecture',
    category: 'Practice',
    difficulty: 'advanced',
    source: 'TYPE RUSH Training Library',
    publishedAt: '2026-03-19',
    isLiveNews: false,
    text: 'Energy recovery systems harvest kinetic energy under heavy braking zones and thermal energy from exhaust gases, deploying instant electric torque on corner exits. Synchronizing combustion combustion timing with battery regeneration demands millisecond software precision under extreme thermal stress.',
  },
];

// Clearly marked cached fallback articles if live RSS news feeds cannot be reached
export const CACHED_NEWS_CHALLENGES: TypingChallenge[] = [
  {
    id: 'cache-world-1',
    title: 'Global Renewable Grid Capacity Reaches Historic Milestone',
    category: 'World News',
    difficulty: 'intermediate',
    source: 'Cached Archive · World Desk',
    publishedAt: '2026-11-28',
    isLiveNews: false,
    isCached: true,
    text: 'International energy agencies report that solar and wind installations surpassed coal generation across several major power grids this quarter. Utility operators are now expanding grid-scale battery storage facilities to stabilize evening peak demand and lower transmission losses.',
  },
  {
    id: 'cache-tech-1',
    title: 'Next-Generation Solid-State Batteries Enter Pilot Production',
    category: 'Technology',
    difficulty: 'intermediate',
    source: 'Cached Archive · Tech Wire',
    publishedAt: '2026-11-30',
    isLiveNews: false,
    isCached: true,
    text: 'Automotive suppliers have begun pilot assembly of solid-state battery packs promising faster charging cycles and improved thermal safety. Early track tests indicate higher energy density with significantly lighter chassis packaging for electric performance vehicles.',
  },
  {
    id: 'cache-ai-1',
    title: 'Open Evaluation Benchmarks Standardize Reasoning Models',
    category: 'Artificial Intelligence',
    difficulty: 'advanced',
    source: 'Cached Archive · AI Digest',
    publishedAt: '2026-12-01',
    isLiveNews: false,
    isCached: true,
    text: 'Research consortiums unveiled updated evaluation suites designed to test verifiable mathematical reasoning, software engineering accuracy, and real-time latency. Transparent scoring methodologies help engineering teams compare model reliability across production workloads.',
  },
  {
    id: 'cache-sports-1',
    title: 'Endurance Championship Sets Record Attendance at Circuit Finale',
    category: 'Sports',
    difficulty: 'beginner',
    source: 'Cached Archive · Motorsport Weekly',
    publishedAt: '2026-12-03',
    isLiveNews: false,
    isCached: true,
    text: 'Fans packed the grandstands for the season finale as eight factory teams battled down to the final lap. A bold late-race tire strategy secured the championship by less than two seconds under bright afternoon skies.',
  },
  {
    id: 'cache-science-1',
    title: 'Deep-Space Observatory Maps High-Resolution Exoplanet Atmospheres',
    category: 'Science',
    difficulty: 'advanced',
    source: 'Cached Archive · Science Journal',
    publishedAt: '2026-12-04',
    isLiveNews: false,
    isCached: true,
    text: 'Astronomers using infrared spectroscopy confirmed distinct chemical signatures across three temperate exoplanets orbiting nearby dwarf stars. New calibration pipelines removed stellar noise, allowing researchers to measure atmospheric water vapor with unprecedented clarity.',
  },
  {
    id: 'cache-business-1',
    title: 'Logistics Networks Adopt Automated Port Scheduling Software',
    category: 'Business',
    difficulty: 'intermediate',
    source: 'Cached Archive · Markets Brief',
    publishedAt: '2026-12-05',
    isLiveNews: false,
    isCached: true,
    text: 'Maritime shipping operators are rolling out coordinated berth-scheduling platforms to reduce container turnaround times at busy coastal terminals. Industry analysts note measurable gains in on-time freight delivery and lower vessel fuel burn.',
  },
  {
    id: 'cache-ent-1',
    title: 'Independent Film Composers Embrace Live Orchestral Recording Sessions',
    category: 'Entertainment',
    difficulty: 'beginner',
    source: 'Cached Archive · Culture Review',
    publishedAt: '2026-12-06',
    isLiveNews: false,
    isCached: true,
    text: 'Scoring stages across London, Prague, and Los Angeles report a surge in bookings from independent filmmakers seeking acoustic warmth. Directors say live ensemble dynamics bring unmistakable emotional weight to theatrical releases.',
  },
];

export function pickPracticeChallenge(
  difficulty: PracticeDifficulty,
  excludeIds: string[] = []
): TypingChallenge {
  const pool = PRACTICE_PARAGRAPHS.filter(
    (p) => p.difficulty === difficulty && !excludeIds.includes(p.id)
  );
  if (pool.length > 0) {
    return pool[Math.floor(Math.random() * pool.length)];
  }
  const fallback = PRACTICE_PARAGRAPHS.filter((p) => p.difficulty === difficulty);
  return fallback[0] || PRACTICE_PARAGRAPHS[0];
}
