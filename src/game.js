export const PIN_COLORS = ['blue', 'green', 'yellow', 'red', 'white'];

export const PIN_LABELS = {
  blue: 'Синий',
  green: 'Зелёный',
  yellow: 'Жёлтый',
  red: 'Красный',
  white: 'Белый',
};

export const DIFFICULTY_PINS = {
  easy: 3,
  medium: 4,
  hard: 5,
};

export const SKILL_MODIFIERS = {
  0: 0,
  1: 1,
  2: 2,
  3: 3,
};

export const MODIFIER_EFFECTS = {
  1: { id: 'none', label: 'Нет эффекта', short: '—' },
  2: { id: 'adjust1', label: '±1 к одному кубику', short: '±1' },
  3: { id: 'rerollAll', label: 'Перебросить все незафиксированные', short: '↻ все' },
  4: { id: 'adjust2', label: '±1 к двум кубикам', short: '±1×2' },
  5: { id: 'fix', label: 'Зафиксировать 1 пин', short: '✓' },
  6: { id: 'fixAdjust', label: 'Зафиксировать пин + ±1 другому', short: '✓ ±1' },
};

export const PRESET_LOCKS = [
  {
    id: 17,
    name: 'Замок #17',
    difficulty: 'easy',
    targets: { blue: 3, green: 5, yellow: 2 },
    noiseThreshold: 2,
  },
  {
    id: 4,
    name: 'Замок #4',
    difficulty: 'medium',
    targets: { blue: 6, green: 2, yellow: 4, red: 1 },
    noiseThreshold: 2,
  },
  {
    id: 31,
    name: 'Сейф #31',
    difficulty: 'hard',
    targets: { blue: 4, green: 1, yellow: 6, red: 3, white: 5 },
    noiseThreshold: 1,
  },
  {
    id: 9,
    name: 'Сундук #9',
    difficulty: 'easy',
    targets: { blue: 1, green: 4, yellow: 6 },
    noiseThreshold: 3,
  },
];

export function formatNoiseThreshold(threshold) {
  if (threshold === 1) return 'Шум +1 за каждую неудачу';
  return `Шум +1 каждые ${threshold} неудачи`;
}

export function computeNoise(failedAttempts, noiseThreshold) {
  const threshold = Math.max(1, noiseThreshold ?? 1);
  return Math.floor(failedAttempts / threshold);
}

export function rollD6() {
  if (typeof globalThis.__lockpickingRoll === 'function') {
    return globalThis.__lockpickingRoll();
  }
  return Math.floor(Math.random() * 6) + 1;
}

export function createLockState(preset, skillLevel, options = {}) {
  const { silent = false } = options;
  const pinColors = PIN_COLORS.slice(0, DIFFICULTY_PINS[preset.difficulty]);
  const pins = pinColors.map((color) => ({
    color,
    target: preset.targets[color],
    fixed: false,
    currentValue: null,
  }));

  return {
    preset,
    skillLevel,
    modifierCount: SKILL_MODIFIERS[skillLevel] ?? 0,
    pins,
    attempt: 0,
    failedAttempts: 0,
    phase: 'ready',
    lockDice: [],
    modifierDice: [],
    usedModifiers: new Set(),
    status: 'active',
    log: silent ? null : [],
  };
}

export function getUnfixedPins(state) {
  return state.pins.filter((p) => !p.fixed);
}

export function checkPinMatches(state) {
  const newlyFixed = [];

  for (const pin of state.pins) {
    if (pin.fixed) continue;
    const die = state.lockDice.find((d) => d.color === pin.color);
    if (die && die.value === pin.target) {
      pin.fixed = true;
      pin.currentValue = die.value;
      newlyFixed.push(pin.color);
    }
  }

  return newlyFixed;
}

export function isLockOpen(state) {
  return state.pins.every((p) => p.fixed);
}

export function getAvailableModifiers(state) {
  return state.modifierDice.filter((_, i) => !state.usedModifiers.has(i));
}

function applyAdjust(state, color, delta) {
  const die = state.lockDice.find((d) => d.color === color);
  const pin = state.pins.find((p) => p.color === color);
  if (!die || !pin || pin.fixed || (delta !== 1 && delta !== -1)) {
    return { ok: false, message: 'Выберите незафиксированный пин и направление ±1' };
  }
  die.value = Math.max(1, Math.min(6, die.value + delta));
  pin.currentValue = die.value;
  return {
    ok: true,
    text: `${PIN_LABELS[color]}: ${delta > 0 ? '+' : ''}${delta} → ${die.value}`,
  };
}

function applyFix(state, color) {
  const pin = state.pins.find((p) => p.color === color);
  if (!pin || pin.fixed) {
    return { ok: false, message: 'Выберите незафиксированный пин' };
  }
  pin.fixed = true;
  pin.currentValue = pin.target;
  const die = state.lockDice.find((d) => d.color === color);
  if (die) die.value = pin.target;
  return { ok: true, text: `${PIN_LABELS[color]} зафиксирован (${pin.target})` };
}

function pushLog(state, entry) {
  if (state.log) state.log.push(entry);
}

export function applyModifierEffect(state, modifierIndex, payload = {}) {
  const mod = state.modifierDice[modifierIndex];
  if (!mod || state.usedModifiers.has(modifierIndex)) {
    return { ok: false, message: 'Модификатор уже использован' };
  }

  const effect = MODIFIER_EFFECTS[mod.value];
  if (!effect) return { ok: false, message: 'Неизвестный эффект' };

  let message = '';

  switch (effect.id) {
    case 'none':
      message = 'Отмычка соскальзывает — без эффекта';
      break;

    case 'adjust1': {
      const result = applyAdjust(state, payload.color, payload.delta);
      if (!result.ok) return result;
      message = result.text;
      break;
    }

    case 'rerollAll': {
      const unfixed = getUnfixedPins(state);
      if (unfixed.length === 0) {
        return { ok: false, message: 'Нет незафиксированных пинов' };
      }
      const results = [];
      for (const pin of unfixed) {
        const die = state.lockDice.find((d) => d.color === pin.color);
        die.value = rollD6();
        pin.currentValue = die.value;
        results.push(`${PIN_LABELS[pin.color]} → ${die.value}`);
      }
      message = `Переброс всех: ${results.join(', ')}`;
      break;
    }

    case 'adjust2': {
      const adjustments = payload.adjustments ?? [];
      if (adjustments.length === 0 || adjustments.length > 2) {
        return { ok: false, message: 'Выберите 1–2 пина и направление ±1 для каждого' };
      }
      const colors = adjustments.map((a) => a.color);
      if (new Set(colors).size !== colors.length) {
        return { ok: false, message: 'Нельзя выбрать один пин дважды' };
      }
      const parts = [];
      for (const { color, delta } of adjustments) {
        const result = applyAdjust(state, color, delta);
        if (!result.ok) return result;
        parts.push(result.text);
      }
      message = parts.join('; ');
      break;
    }

    case 'fix': {
      const result = applyFix(state, payload.color);
      if (!result.ok) return result;
      message = result.text;
      break;
    }

    case 'fixAdjust': {
      const { fixColor, adjustColor, delta } = payload;
      if (!fixColor) {
        return { ok: false, message: 'Выберите пин для фиксации' };
      }
      const fixResult = applyFix(state, fixColor);
      if (!fixResult.ok) return fixResult;

      const otherUnfixed = getUnfixedPins(state);
      if (otherUnfixed.length === 0) {
        message = fixResult.text;
        break;
      }

      if (!adjustColor || adjustColor === fixColor) {
        return { ok: false, message: 'Выберите другой незафиксированный пин для ±1' };
      }

      const adjustResult = applyAdjust(state, adjustColor, delta);
      if (!adjustResult.ok) return adjustResult;
      message = `${fixResult.text}; ${adjustResult.text}`;
      break;
    }

    default:
      return { ok: false, message: 'Неизвестный эффект' };
  }

  state.usedModifiers.add(modifierIndex);
  pushLog(state, { type: 'modifier', text: message });
  return { ok: true, message };
}

export function performRoll(state) {
  const unfixed = getUnfixedPins(state);
  if (unfixed.length === 0) return state;

  state.attempt += 1;
  state.phase = 'rolled';
  state.usedModifiers = new Set();

  state.lockDice = unfixed.map((pin) => ({
    color: pin.color,
    value: rollD6(),
    type: 'lock',
  }));

  for (const pin of unfixed) {
    const die = state.lockDice.find((d) => d.color === pin.color);
    pin.currentValue = die.value;
  }

  state.modifierDice = Array.from({ length: state.modifierCount }, () => ({
    value: rollD6(),
    type: 'modifier',
  }));

  const fixed = checkPinMatches(state);
  if (fixed.length > 0) {
    pushLog(state, {
      type: 'match',
      text: `Совпадение: ${fixed.map((c) => PIN_LABELS[c]).join(', ')}`,
    });
  }

  if (isLockOpen(state)) {
    state.status = 'success';
    state.phase = 'done';
    pushLog(state, { type: 'success', text: 'Замок вскрыт!' });
  } else {
    state.phase = 'modifiers';
  }

  pushLog(state, {
    type: 'roll',
    text: `Попытка ${state.attempt}: бросок ${state.lockDice.length} кубиков замка + ${state.modifierDice.length} модификаторов`,
  });

  return state;
}

export function finishModifierPhase(state) {
  if (isLockOpen(state)) {
    state.status = 'success';
    state.phase = 'done';
    pushLog(state, { type: 'success', text: 'Замок вскрыт!' });
  } else {
    state.failedAttempts += 1;
    state.phase = 'failed';
    const noise = computeNoise(state.failedAttempts, state.preset.noiseThreshold);
    const prevNoise = computeNoise(state.failedAttempts - 1, state.preset.noiseThreshold);
    const noiseGained = noise - prevNoise;
    const noiseNote =
      noiseGained > 0
        ? ` Шум +${noiseGained} (всего ${noise}).`
        : ` До шума: ${state.preset.noiseThreshold - (state.failedAttempts % state.preset.noiseThreshold)} неудач.`;
    pushLog(state, {
      type: 'fail',
      text: `Неудача ${state.failedAttempts}.${noiseNote}`,
    });
  }
  return state;
}

export function continueLockpicking(state) {
  if (state.status !== 'active') return state;
  state.phase = 'ready';
  state.lockDice = [];
  state.modifierDice = [];
  state.usedModifiers = new Set();
  return state;
}
