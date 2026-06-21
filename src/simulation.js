import {
  PIN_COLORS,
  DIFFICULTY_PINS,
  MODIFIER_EFFECTS,
  computeNoise,
  createLockState,
  getUnfixedPins,
  checkPinMatches,
  isLockOpen,
  applyModifierEffect,
  performRoll,
  continueLockpicking,
} from './game.js';

const DIFFICULTIES = ['easy', 'medium', 'hard'];
const SKILL_LEVELS = [0, 1, 2, 3];
const NOISE_THRESHOLDS_BY_DIFFICULTY = {
  easy: [2, 3],
  medium: [2],
  hard: [1, 2],
};
const EFFECT_PRIORITY = { fixAdjust: 6, fix: 5, adjust2: 4, rerollAll: 3, adjust1: 2, none: 1 };

function mulberry32(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const index = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(sorted.length - 1, index))];
}

function mean(values) {
  if (values.length === 0) return 0;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function aggregateMetric(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    games: values.length,
    avg: mean(values),
    min: sorted[0] ?? 0,
    max: sorted[sorted.length - 1] ?? 0,
    p50: percentile(sorted, 50),
    p90: percentile(sorted, 90),
    p95: percentile(sorted, 95),
  };
}

export function createRandomLockPreset(difficulty, rng = Math.random) {
  const pinCount = DIFFICULTY_PINS[difficulty];
  const colors = PIN_COLORS.slice(0, pinCount);
  const targets = {};
  const thresholds = NOISE_THRESHOLDS_BY_DIFFICULTY[difficulty];
  const noiseThreshold = thresholds[Math.floor(rng() * thresholds.length)];

  for (const color of colors) {
    targets[color] = Math.floor(rng() * 6) + 1;
  }

  return {
    id: null,
    name: `random-${difficulty}`,
    difficulty,
    targets,
    noiseThreshold,
  };
}

function buildGroupStats(subset) {
  const noiseValues = subset.map((result) => result.noise);
  const attemptValues = subset.map((result) => result.attempts);
  const noiseStats = aggregateMetric(noiseValues);
  const attemptStats = aggregateMetric(attemptValues);

  return {
    avgNoise: noiseStats.avg,
    noiseP50: noiseStats.p50,
    noiseP90: noiseStats.p90,
    noiseP95: noiseStats.p95,
    noiseMin: noiseStats.min,
    noiseMax: noiseStats.max,
    avgAttempts: attemptStats.avg,
    attemptsP50: attemptStats.p50,
    avgFailedAttempts: mean(subset.map((result) => result.failedAttempts)),
    avgNoiseThreshold: mean(subset.map((result) => result.noiseThreshold)),
    successRate: subset.filter((result) => result.success).length / subset.length,
    games: subset.length,
  };
}

function getDieValue(state, color) {
  const die = state.lockDice.find((d) => d.color === color);
  return die?.value ?? null;
}

function pinDistance(state, pin) {
  const value = getDieValue(state, pin.color);
  if (value === null) return 6;
  return Math.abs(value - pin.target);
}

function getAdjustOptions(state) {
  const options = [];

  for (const pin of getUnfixedPins(state)) {
    const value = getDieValue(state, pin.color);
    if (value === null) continue;

    for (const delta of [-1, 1]) {
      const next = value + delta;
      if (next < 1 || next > 6) continue;

      const benefit =
        next === pin.target ? 1000 : Math.abs(value - pin.target) - Math.abs(next - pin.target);

      if (benefit > 0) {
        options.push({ color: pin.color, delta, benefit });
      }
    }
  }

  return options.sort((a, b) => b.benefit - a.benefit);
}

function pickHardestPins(state, count = 1) {
  return getUnfixedPins(state)
    .map((pin) => ({ pin, distance: pinDistance(state, pin) }))
    .sort((a, b) => b.distance - a.distance || a.pin.color.localeCompare(b.pin.color))
    .slice(0, count)
    .map((entry) => entry.pin);
}

function shouldRerollAll(state) {
  const unfixed = getUnfixedPins(state);
  if (unfixed.length === 0) return false;

  const adjustOptions = getAdjustOptions(state);
  if (adjustOptions.some((option) => option.benefit >= 1000)) return false;
  if (adjustOptions.length > 0) return false;

  const distances = unfixed.map((pin) => pinDistance(state, pin));
  const avgDistance = mean(distances);
  return unfixed.length >= 2 || avgDistance >= 2;
}

export class GreedyModifierStrategy {
  plan(modIndex, state) {
    const mod = state.modifierDice[modIndex];
    if (!mod) return null;

    const effect = MODIFIER_EFFECTS[mod.value];
    if (!effect) return null;

    switch (effect.id) {
      case 'none':
        return null;

      case 'adjust1': {
        const [best] = getAdjustOptions(state);
        if (!best) return null;
        return { color: best.color, delta: best.delta };
      }

      case 'rerollAll':
        return shouldRerollAll(state) ? {} : null;

      case 'adjust2': {
        const options = getAdjustOptions(state);
        if (options.length === 0) return null;

        const adjustments = [];
        const used = new Set();

        for (const option of options) {
          if (used.has(option.color)) continue;
          adjustments.push({ color: option.color, delta: option.delta });
          used.add(option.color);
          if (adjustments.length === 2) break;
        }

        return { adjustments };
      }

      case 'fix': {
        const [hardest] = pickHardestPins(state, 1);
        return hardest ? { color: hardest.color } : null;
      }

      case 'fixAdjust': {
        const [hardest, second] = pickHardestPins(state, 2);
        if (!hardest) return null;

        if (!second) {
          return { fixColor: hardest.color };
        }

        const adjustOptions = getAdjustOptions(state).filter((option) => option.color !== hardest.color);
        if (adjustOptions.length === 0) {
          return { fixColor: hardest.color };
        }

        const best = adjustOptions[0];
        return {
          fixColor: hardest.color,
          adjustColor: best.color,
          delta: best.delta,
        };
      }

      default:
        return null;
    }
  }

  applyAll(state) {
    const order = state.modifierDice
      .map((mod, index) => ({ index, mod, effect: MODIFIER_EFFECTS[mod.value] }))
      .filter((entry) => !state.usedModifiers.has(entry.index))
      .sort((a, b) => (EFFECT_PRIORITY[b.effect.id] ?? 0) - (EFFECT_PRIORITY[a.effect.id] ?? 0));

    for (const { index } of order) {
      if (state.usedModifiers.has(index) || isLockOpen(state)) break;

      const payload = this.plan(index, state);
      if (!payload) continue;

      const result = applyModifierEffect(state, index, payload);
      if (!result.ok) continue;

      checkPinMatches(state);
    }
  }
}

export class LockpickingSimulator {
  constructor(options = {}) {
    this.strategy = options.strategy ?? new GreedyModifierStrategy();
    this.maxAttempts = options.maxAttempts ?? 200;
    this.rng = options.rng ?? Math.random;
  }

  roll(value = this.rng()) {
    return Math.floor(value * 6) + 1;
  }

  simulateGame(preset, skillLevel) {
    const originalRoll = globalThis.__lockpickingRoll;
    globalThis.__lockpickingRoll = () => this.roll();

    const state = createLockState(preset, skillLevel, { silent: true });

    try {
      while (!isLockOpen(state) && state.attempt < this.maxAttempts) {
        performRoll(state);

        if (isLockOpen(state)) break;

        this.strategy.applyAll(state);

        if (isLockOpen(state)) {
          state.status = 'success';
          break;
        }

        state.failedAttempts += 1;
        continueLockpicking(state);
      }

      return {
        attempts: state.attempt,
        failedAttempts: state.failedAttempts,
        noise: computeNoise(state.failedAttempts, preset.noiseThreshold),
        noiseThreshold: preset.noiseThreshold,
        success: isLockOpen(state),
        difficulty: preset.difficulty,
        skillLevel,
        pinCount: state.pins.length,
        targets: { ...preset.targets },
      };
    } finally {
      if (originalRoll === undefined) {
        delete globalThis.__lockpickingRoll;
      } else {
        globalThis.__lockpickingRoll = originalRoll;
      }
    }
  }
}

export class MonteCarloBalanceTest {
  constructor(options = {}) {
    this.games = options.games ?? 1000;
    this.seed = options.seed ?? Date.now();
    this.rng = options.seed != null ? mulberry32(options.seed) : Math.random;
    this.simulator = new LockpickingSimulator({
      strategy: options.strategy ?? new GreedyModifierStrategy(),
      maxAttempts: options.maxAttempts ?? 200,
      rng: this.rng,
    });
  }

  buildScenarioPlan() {
    const combos = [];
    for (const difficulty of DIFFICULTIES) {
      for (const skillLevel of SKILL_LEVELS) {
        combos.push({ difficulty, skillLevel });
      }
    }

    const plan = [];
    const base = Math.floor(this.games / combos.length);
    let remainder = this.games % combos.length;

    for (const combo of combos) {
      const count = base + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;

      for (let i = 0; i < count; i += 1) {
        plan.push({
          ...combo,
          preset: createRandomLockPreset(combo.difficulty, this.rng),
        });
      }
    }

    for (let i = plan.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.rng() * (i + 1));
      [plan[i], plan[j]] = [plan[j], plan[i]];
    }

    return plan;
  }

  run() {
    const plan = this.buildScenarioPlan();
    const results = [];

    for (const scenario of plan) {
      results.push(this.simulator.simulateGame(scenario.preset, scenario.skillLevel));
    }

    return this.summarize(results);
  }

  summarize(results) {
    const successes = results.filter((result) => result.success);

    const byDifficulty = {};
    const bySkill = {};
    const byCombo = {};
    const byNoiseThreshold = {};

    for (const difficulty of DIFFICULTIES) {
      const subset = results.filter((result) => result.difficulty === difficulty);
      byDifficulty[difficulty] = buildGroupStats(subset);
    }

    for (const skillLevel of SKILL_LEVELS) {
      const subset = results.filter((result) => result.skillLevel === skillLevel);
      bySkill[skillLevel] = buildGroupStats(subset);
    }

    for (const difficulty of DIFFICULTIES) {
      for (const skillLevel of SKILL_LEVELS) {
        const key = `${difficulty}/skill-${skillLevel}`;
        const subset = results.filter(
          (result) => result.difficulty === difficulty && result.skillLevel === skillLevel,
        );
        byCombo[key] = buildGroupStats(subset);
      }
    }

    const thresholds = [...new Set(results.map((result) => result.noiseThreshold))].sort((a, b) => a - b);
    for (const noiseThreshold of thresholds) {
      const subset = results.filter((result) => result.noiseThreshold === noiseThreshold);
      byNoiseThreshold[noiseThreshold] = buildGroupStats(subset);
    }

    return {
      config: {
        games: results.length,
        seed: this.seed,
        strategy: 'greedy',
      },
      overall: buildGroupStats(results),
      byDifficulty,
      bySkill,
      byCombo,
      byNoiseThreshold,
      samples: results.slice(0, 5),
    };
  }
}
