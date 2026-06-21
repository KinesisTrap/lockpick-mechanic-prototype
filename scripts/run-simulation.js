import { MonteCarloBalanceTest } from '../src/simulation.js';

const games = Number(process.argv[2]) || 1000;
const seedArg = process.argv.find((arg) => arg.startsWith('--seed='));
const seed = seedArg ? Number(seedArg.split('=')[1]) : Date.now();

const difficultyLabels = {
  easy: 'Лёгкий (3 пина)',
  medium: 'Средний (4 пина)',
  hard: 'Сложный (5 пинов)',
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

printSection('Монте-Карло: баланс взлома');
console.log(`Игр: ${report.config.games}`);
console.log(`Seed: ${report.config.seed}`);
console.log(`Стратегия модификаторов: ${report.config.strategy}`);
console.log(`Время: ${formatNumber(elapsedMs, 0)} мс`);

printSection('Общая статистика (шум)');
console.log(`Средний шум:            ${formatNumber(report.overall.avgNoise)}`);
console.log(`Медиана шума (p50):     ${report.overall.noiseP50}`);
console.log(`p90 / p95 шума:         ${report.overall.noiseP90} / ${report.overall.noiseP95}`);
console.log(`Мин / макс шума:        ${report.overall.noiseMin} / ${report.overall.noiseMax}`);
console.log(`Средний порог шума:     ${formatNumber(report.overall.avgNoiseThreshold)}`);
console.log(`Среднее попыток:        ${formatNumber(report.overall.avgAttempts)} (справочно)`);
console.log(`Успешность:             ${formatNumber(report.overall.successRate * 100, 1)}%`);

printSection('По порогу шума (noise threshold)');
for (const [threshold, stats] of Object.entries(report.byNoiseThreshold)) {
  console.log(
    `Порог ${threshold}: avg шум=${formatNumber(stats.avgNoise)} | p50=${stats.noiseP50} | p90=${stats.noiseP90} | игр=${stats.games}`,
  );
}

printSection('По сложности замка');
for (const [difficulty, stats] of Object.entries(report.byDifficulty)) {
  console.log(
    `${difficultyLabels[difficulty]}: avg шум=${formatNumber(stats.avgNoise)} | p50=${stats.noiseP50} | порог=${formatNumber(stats.avgNoiseThreshold)} | попыток=${formatNumber(stats.avgAttempts)}`,
  );
}

printSection('По уровню навыка');
for (const [skill, stats] of Object.entries(report.bySkill)) {
  console.log(
    `Навык ${skill}: avg шум=${formatNumber(stats.avgNoise)} | p50=${stats.noiseP50} | p90=${stats.noiseP90} | попыток=${formatNumber(stats.avgAttempts)}`,
  );
}

printSection('Матрица: сложность × навык (средний шум)');
console.log('              Навык 0   Навык 1   Навык 2   Навык 3');
for (const difficulty of ['easy', 'medium', 'hard']) {
  const label = difficulty.padEnd(12, ' ');
  const cells = [0, 1, 2, 3].map((skill) => {
    const key = `${difficulty}/skill-${skill}`;
    return formatNumber(report.byCombo[key].avgNoise, 2).padStart(8, ' ');
  });
  console.log(`${label}${cells.join('')}`);
}

printSection('Матрица: сложность × навык (медиана шума p50)');
console.log('              Навык 0   Навык 1   Навык 2   Навык 3');
for (const difficulty of ['easy', 'medium', 'hard']) {
  const label = difficulty.padEnd(12, ' ');
  const cells = [0, 1, 2, 3].map((skill) => {
    const key = `${difficulty}/skill-${skill}`;
    return String(report.byCombo[key].noiseP50).padStart(8, ' ');
  });
  console.log(`${label}${cells.join('')}`);
}
