import { MonteCarloBalanceTest } from '../src/simulation.js';

const games = Number(process.argv[2]) || 1000;
const seedArg = process.argv.find((arg) => arg.startsWith('--seed='));
const seed = seedArg ? Number(seedArg.split('=')[1]) : Date.now();

const difficultyLabels = {
  easy: 'Easy (3 pins)',
  medium: 'Medium (4 pins)',
  hard: 'Hard (5 pins)',
};

function formatNumber(value, digits = 2) {
  return Number(value).toFixed(digits);
}

function printSection(title) {
  console.log(`\n${title}`);
  console.log('-'.repeat(title.length));
}

const test = new MonteCarloBalanceTest({ games, seed });
const startedAt = performance.now();
const report = test.run();
const elapsedMs = performance.now() - startedAt;

printSection('Monte Carlo: lockpicking balance');
console.log(`Games: ${report.config.games}`);
console.log(`Seed: ${report.config.seed}`);
console.log(`Modifier strategy: ${report.config.strategy}`);
console.log(`Time: ${formatNumber(elapsedMs, 0)} ms`);

printSection('Overall statistics (noise)');
console.log(`Average noise:          ${formatNumber(report.overall.avgNoise)}`);
console.log(`Noise median (p50):     ${report.overall.noiseP50}`);
console.log(`Noise p90 / p95:        ${report.overall.noiseP90} / ${report.overall.noiseP95}`);
console.log(`Noise min / max:        ${report.overall.noiseMin} / ${report.overall.noiseMax}`);
console.log(`Average noise threshold: ${formatNumber(report.overall.avgNoiseThreshold)}`);
console.log(`Average attempts:       ${formatNumber(report.overall.avgAttempts)} (reference)`);
console.log(`Success rate:           ${formatNumber(report.overall.successRate * 100, 1)}%`);

printSection('By noise threshold');
for (const [threshold, stats] of Object.entries(report.byNoiseThreshold)) {
  console.log(
    `Threshold ${threshold}: avg noise=${formatNumber(stats.avgNoise)} | p50=${stats.noiseP50} | p90=${stats.noiseP90} | games=${stats.games}`,
  );
}

printSection('By lock difficulty');
for (const [difficulty, stats] of Object.entries(report.byDifficulty)) {
  console.log(
    `${difficultyLabels[difficulty]}: avg noise=${formatNumber(stats.avgNoise)} | p50=${stats.noiseP50} | threshold=${formatNumber(stats.avgNoiseThreshold)} | attempts=${formatNumber(stats.avgAttempts)}`,
  );
}

printSection('By skill level');
for (const [skill, stats] of Object.entries(report.bySkill)) {
  console.log(
    `Skill ${skill}: avg noise=${formatNumber(stats.avgNoise)} | p50=${stats.noiseP50} | p90=${stats.noiseP90} | attempts=${formatNumber(stats.avgAttempts)}`,
  );
}

printSection('Matrix: difficulty × skill (average noise)');
console.log('              Skill 0   Skill 1   Skill 2   Skill 3');
for (const difficulty of ['easy', 'medium', 'hard']) {
  const label = difficulty.padEnd(12, ' ');
  const cells = [0, 1, 2, 3].map((skill) => {
    const key = `${difficulty}/skill-${skill}`;
    return formatNumber(report.byCombo[key].avgNoise, 2).padStart(8, ' ');
  });
  console.log(`${label}${cells.join('')}`);
}

printSection('Matrix: difficulty × skill (noise median p50)');
console.log('              Skill 0   Skill 1   Skill 2   Skill 3');
for (const difficulty of ['easy', 'medium', 'hard']) {
  const label = difficulty.padEnd(12, ' ');
  const cells = [0, 1, 2, 3].map((skill) => {
    const key = `${difficulty}/skill-${skill}`;
    return String(report.byCombo[key].noiseP50).padStart(8, ' ');
  });
  console.log(`${label}${cells.join('')}`);
}
