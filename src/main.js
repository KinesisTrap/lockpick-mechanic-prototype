import './styles.css';
import { animateRoll, renderStaticDice } from './dice.js';
import {
  PRESET_LOCKS,
  PIN_LABELS,
  MODIFIER_EFFECTS,
  SKILL_MODIFIERS,
  DIFFICULTY_PINS,
  formatNoiseThreshold,
  computeNoise,
  createLockState,
  performRoll,
  checkPinMatches,
  applyModifierEffect,
  finishModifierPhase,
  continueLockpicking,
  getAvailableModifiers,
  isLockOpen,
} from './game.js';

let state = null;
let rolling = false;
let modifierSelection = null;

const app = document.getElementById('app');

function difficultyLabel(d) {
  return { easy: 'Лёгкий', medium: 'Средний', hard: 'Сложный' }[d] ?? d;
}

function render() {
  if (!state) {
    app.innerHTML = renderSetup();
    bindSetupEvents();
    return;
  }

  app.innerHTML = renderGame();
  bindGameEvents();
  updateDiceAreas();
  updateModifierPanel();
}

function renderSetup() {
  const lockOptions = PRESET_LOCKS.map(
    (l) =>
      `<option value="${l.id}">${l.name} — ${difficultyLabel(l.difficulty)}, ${DIFFICULTY_PINS[l.difficulty]} пина</option>`,
  ).join('');

  return `
    <div class="layout setup">
      <header class="header">
        <p class="eyebrow">Playtest Prototype</p>
        <h1>Взлом замка</h1>
        <p class="subtitle">Настольная механика с цветными кубиками пинов и модификаторами навыка</p>
      </header>

      <section class="panel setup-panel">
        <h2>Настройка сессии</h2>

        <label class="field">
          <span>Замок из книги приключений</span>
          <select id="lock-select">${lockOptions}</select>
        </label>

        <label class="field">
          <span>Навык взлома</span>
          <select id="skill-select">
            <option value="0">0 — без модификаторов</option>
            <option value="1">1 — 1 кубик модификатора</option>
            <option value="2" selected>2 — 2 кубика модификатора</option>
            <option value="3">3 — 3 кубика модификатора</option>
          </select>
        </label>

        <div id="lock-preview" class="lock-preview"></div>

        <button id="start-btn" class="btn btn--primary btn--large">Начать взлом</button>
      </section>

      <footer class="footer-note">
        Последствия неуспеха не отслеживаются — только счётчик неудачных попыток для плейтеста.
      </footer>
    </div>
  `;
}

function renderLockPreview(lockId) {
  const lock = PRESET_LOCKS.find((l) => l.id === Number(lockId)) ?? PRESET_LOCKS[0];
  const pins = Object.entries(lock.targets)
    .map(([color, val]) => `<span class="pin-tag pin-tag--${color}">${PIN_LABELS[color]} = ${val}</span>`)
    .join('');

  return `
    <div class="preview-card">
      <div class="preview-row"><span class="muted">Сложность</span><strong>${difficultyLabel(lock.difficulty)}</strong></div>
      <div class="preview-row"><span class="muted">Комбинация</span><div class="pin-tags">${pins}</div></div>
      <div class="preview-row"><span class="muted">Порог шума</span><strong>${lock.noiseThreshold} — ${formatNoiseThreshold(lock.noiseThreshold)}</strong></div>
    </div>
  `;
}

function renderGame() {
  const { preset, pins, attempt, failedAttempts, skillLevel, modifierCount, phase, status } = state;
  const noise = computeNoise(failedAttempts, preset.noiseThreshold);

  const pinCards = pins
    .map((pin) => {
      const matched = pin.fixed;
      const current = pin.currentValue;
      const showCurrent = current !== null && !pin.fixed;

      return `
        <div class="pin-card ${matched ? 'pin-card--fixed' : ''} pin-card--${pin.color}">
          <div class="pin-card__color">${PIN_LABELS[pin.color]}</div>
          <div class="pin-card__target">
            <span class="label">Цель</span>
            <span class="value">${pin.target}</span>
          </div>
          <div class="pin-card__status">
            ${
              matched
                ? '<span class="badge badge--ok">Зафиксирован</span>'
                : showCurrent
                  ? `<span class="badge badge--roll">${current}</span>`
                  : '<span class="badge badge--pending">—</span>'
            }
          </div>
        </div>
      `;
    })
    .join('');

  const statusBanner =
    status === 'success'
      ? '<div class="banner banner--success">Замок вскрыт!</div>'
      : phase === 'failed'
        ? `<div class="banner banner--warn">Попытка неудачна — ${formatNoiseThreshold(preset.noiseThreshold)}</div>`
        : '';

  const actionButtons = renderActionButtons();

  return `
    <div class="layout game">
      <header class="game-header">
        <div>
          <p class="eyebrow">${preset.name}</p>
          <h1>Взлом</h1>
        </div>
        <div class="stats">
          <div class="stat">
            <span class="stat__label">Попытка</span>
            <span class="stat__value">${attempt}</span>
          </div>
          <div class="stat stat--warn">
            <span class="stat__label">Шум</span>
            <span class="stat__value">${noise}</span>
          </div>
          <div class="stat">
            <span class="stat__label">Неудач</span>
            <span class="stat__value">${failedAttempts}</span>
          </div>
          <div class="stat">
            <span class="stat__label">Порог</span>
            <span class="stat__value">${preset.noiseThreshold}</span>
          </div>
          <div class="stat">
            <span class="stat__label">Навык</span>
            <span class="stat__value">${skillLevel}</span>
          </div>
          <div class="stat">
            <span class="stat__label">Модиф.</span>
            <span class="stat__value">${modifierCount}</span>
          </div>
        </div>
      </header>

      ${statusBanner}

      <section class="pins-grid">${pinCards}</section>

      <section class="dice-zone panel">
        <div class="dice-zone__header">
          <h2>Кубики замка</h2>
          <span class="muted">Незафиксированные пины</span>
        </div>
        <div id="lock-dice" class="dice-row"></div>

        <div class="dice-zone__header">
          <h2>Модификаторы</h2>
          <span class="muted">Личный ресурс персонажа</span>
        </div>
        <div id="modifier-dice" class="dice-row"></div>
      </section>

      <section id="modifier-panel" class="panel modifier-panel hidden"></section>

      <section class="actions">${actionButtons}</section>

      <section class="panel log-panel">
        <h2>Журнал</h2>
        <ul id="log-list" class="log-list">
          ${state.log
            .slice()
            .reverse()
            .map((e) => `<li class="log-item log-item--${e.type}">${e.text}</li>`)
            .join('')}
        </ul>
      </section>

      <button id="reset-btn" class="btn btn--ghost">Новая сессия</button>
    </div>
  `;
}

function renderActionButtons() {
  const { phase, status } = state;

  if (status === 'success') {
    return `<button id="reset-btn-inline" class="btn btn--primary">Новая сессия</button>`;
  }

  if (phase === 'ready') {
    return `<button id="roll-btn" class="btn btn--primary btn--large" ${rolling ? 'disabled' : ''}>
      Бросить кубики
    </button>`;
  }

  if (phase === 'modifiers') {
    return `
      <button id="skip-modifiers-btn" class="btn btn--secondary">Пропустить оставшиеся эффекты</button>
      <button id="resolve-btn" class="btn btn--primary">Завершить попытку</button>
    `;
  }

  if (phase === 'failed') {
    return `
      <button id="continue-btn" class="btn btn--primary btn--large">Продолжить взлом</button>
      <button id="abort-btn" class="btn btn--ghost">Прекратить</button>
    `;
  }

  return '';
}

function updateDiceAreas() {
  const lockContainer = document.getElementById('lock-dice');
  const modContainer = document.getElementById('modifier-dice');
  if (!lockContainer || !modContainer) return;

  if (state.lockDice.length > 0) {
    renderStaticDice(lockContainer, state.lockDice);
  } else {
    lockContainer.innerHTML = '<p class="muted dice-placeholder">Ожидание броска…</p>';
  }

  if (state.modifierDice.length > 0) {
    renderStaticDice(
      modContainer,
      state.modifierDice.map((d, i) => ({
        ...d,
        used: state.usedModifiers.has(i),
      })),
    );
    modContainer.querySelectorAll('.die').forEach((el, i) => {
      if (state.usedModifiers.has(i)) el.classList.add('die--used');
    });
  } else {
    modContainer.innerHTML = '<p class="muted dice-placeholder">—</p>';
  }
}

function updateModifierPanel() {
  const panel = document.getElementById('modifier-panel');
  if (!panel) return;

  if (state.phase !== 'modifiers') {
    panel.classList.add('hidden');
    panel.innerHTML = '';
    modifierSelection = null;
    return;
  }

  panel.classList.remove('hidden');
  const available = getAvailableModifiers(state);

  if (available.length === 0) {
    panel.innerHTML = `
      <h2>Эффекты модификаторов</h2>
      <p class="muted">Все эффекты использованы или отсутствуют.</p>
    `;
    return;
  }

  if (modifierSelection) {
    panel.innerHTML = renderModifierAction(modifierSelection);
    bindModifierActionEvents();
    return;
  }

  const cards = state.modifierDice
    .map((mod, i) => {
      if (state.usedModifiers.has(i)) return '';
      const effect = MODIFIER_EFFECTS[mod.value];
      return `
        <button class="mod-card" data-mod-index="${i}">
          <span class="mod-card__value">${mod.value}</span>
          <span class="mod-card__effect">${effect.label}</span>
          <span class="mod-card__hint">${effect.short}</span>
        </button>
      `;
    })
    .join('');

  panel.innerHTML = `
    <h2>Применить эффекты</h2>
    <p class="muted">Каждый модификатор — один раз за попытку. После эффектов проверяются совпадения.</p>
    <div class="mod-grid">${cards}</div>
  `;

  panel.querySelectorAll('.mod-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      const index = Number(btn.dataset.modIndex);
      const mod = state.modifierDice[index];
      const effect = MODIFIER_EFFECTS[mod.value];

      if (effect.id === 'none') {
        applyModifierEffect(state, index);
        checkPinMatches(state);
        if (isLockOpen(state)) {
          state.status = 'success';
          state.phase = 'done';
          state.log.push({ type: 'success', text: 'Замок вскрыт!' });
        }
        render();
        return;
      }

      modifierSelection = { index, effect: effect.id };
      render();
    });
  });
}

function renderModifierAction(selection) {
  const { index, effect, step, fixColor, pendingAdjustments } = selection;
  const mod = state.modifierDice[index];
  const unfixed = state.pins.filter((p) => !p.fixed);

  const pinButtons = (exclude = null) =>
    unfixed
      .filter((p) => p.color !== exclude)
      .map(
        (p) =>
          `<button class="chip chip--${p.color}" data-color="${p.color}">${PIN_LABELS[p.color]} (${p.currentValue ?? '?'})</button>`,
      )
      .join('');

  const deltaButtons = () => `
    <button class="chip" data-delta="-1">−1</button>
    <button class="chip" data-delta="1">+1</button>
  `;

  const titles = {
    adjust1: '±1 к одному кубику',
    rerollAll: 'Перебросить все незафиксированные',
    adjust2: '±1 к двум кубикам',
    fix: 'Зафиксировать пин',
    fixAdjust: 'Зафиксировать пин + ±1 другому',
  };

  let body = '';

  if (effect === 'adjust1') {
    body = `
      <div class="chip-row" id="adjust-pins">${pinButtons()}</div>
      <div class="chip-row hidden" id="adjust-delta">${deltaButtons()}</div>
    `;
  } else if (effect === 'rerollAll') {
    const list = unfixed.map((p) => `${PIN_LABELS[p.color]} (${p.currentValue ?? '?'})`).join(', ');
    body = `
      <p class="muted">Будут переброшены: ${list}</p>
      <button id="confirm-reroll-all" class="btn btn--primary">Перебросить все</button>
    `;
  } else if (effect === 'adjust2') {
    const selected = pendingAdjustments ?? [];
    const selectedHtml = selected
      .map((a) => `<span class="chip chip--${a.color} chip--active">${PIN_LABELS[a.color]} ${a.delta > 0 ? '+' : ''}${a.delta}</span>`)
      .join('');

    body = `
      <p class="muted">Выберите 1–2 пина, затем ±1 для каждого</p>
      <div class="chip-row" id="adjust2-pins">${pinButtons()}</div>
      <div class="chip-row hidden" id="adjust2-delta">${deltaButtons()}</div>
      <div id="adjust2-selected" class="selected-chips">${selectedHtml}</div>
      ${selected.length > 0 ? '<button id="confirm-adjust2" class="btn btn--primary">Применить</button>' : ''}
    `;
  } else if (effect === 'fix') {
    body = `<div class="chip-row">${pinButtons()}</div>`;
  } else if (effect === 'fixAdjust') {
    if (step === 'adjust') {
      body = `
        <p class="muted">${PIN_LABELS[fixColor]} будет зафиксирован. Выберите другой пин:</p>
        <div class="chip-row" id="fix-adjust-pins">${pinButtons()}</div>
        <div class="chip-row hidden" id="fix-adjust-delta">${deltaButtons()}</div>
      `;
    } else {
      body = `
        <p class="muted">Шаг 1 — выберите пин для фиксации:</p>
        <div class="chip-row" id="fix-adjust-fix">${pinButtons()}</div>
      `;
    }
  }

  return `
    <div class="modifier-action">
      <button id="cancel-mod" class="btn btn--ghost btn--sm">← Назад</button>
      <h2>${titles[effect]} <span class="muted">(кубик ${mod.value})</span></h2>
      ${body}
    </div>
  `;
}

function bindModifierActionEvents() {
  const { index, effect } = modifierSelection;

  document.getElementById('cancel-mod')?.addEventListener('click', () => {
    modifierSelection = null;
    render();
  });

  if (effect === 'adjust1') {
    let selectedColor = null;
    const deltaRow = document.getElementById('adjust-delta');

    document.querySelectorAll('#adjust-pins .chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#adjust-pins .chip').forEach((c) => c.classList.remove('chip--active'));
        chip.classList.add('chip--active');
        selectedColor = chip.dataset.color;
        deltaRow?.classList.remove('hidden');
      });
    });

    deltaRow?.querySelectorAll('[data-delta]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!selectedColor) return;
        const result = applyModifierEffect(state, index, {
          color: selectedColor,
          delta: Number(btn.dataset.delta),
        });
        if (!result.ok) return alert(result.message);
        checkPinMatches(state);
        handlePostModifier();
      });
    });
  }

  if (effect === 'rerollAll') {
    document.getElementById('confirm-reroll-all')?.addEventListener('click', async () => {
      const result = applyModifierEffect(state, index);
      if (!result.ok) return alert(result.message);

      checkPinMatches(state);
      render();

      const lockEl = document.getElementById('lock-dice');
      lockEl?.querySelectorAll('.die').forEach((el) => el.classList.add('die--rolling'));
      await new Promise((r) => setTimeout(r, 500));
      lockEl?.querySelectorAll('.die').forEach((el) => el.classList.remove('die--rolling'));

      handlePostModifier();
    });
  }

  if (effect === 'adjust2') {
    let currentColor = null;
    const pending = modifierSelection.pendingAdjustments ?? [];
    const deltaRow = document.getElementById('adjust2-delta');

    document.querySelectorAll('#adjust2-pins .chip').forEach((chip) => {
      const color = chip.dataset.color;
      if (pending.some((a) => a.color === color)) {
        chip.disabled = true;
        chip.classList.add('chip--used');
        return;
      }
      chip.addEventListener('click', () => {
        document.querySelectorAll('#adjust2-pins .chip').forEach((c) => c.classList.remove('chip--active'));
        chip.classList.add('chip--active');
        currentColor = color;
        deltaRow?.classList.remove('hidden');
      });
    });

    deltaRow?.querySelectorAll('[data-delta]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!currentColor) return;
        const delta = Number(btn.dataset.delta);
        const next = [...pending, { color: currentColor, delta }];
        if (next.length >= 2) {
          const result = applyModifierEffect(state, index, { adjustments: next });
          if (!result.ok) return alert(result.message);
          checkPinMatches(state);
          handlePostModifier();
        } else {
          modifierSelection.pendingAdjustments = next;
          modifierSelection.currentColor = null;
          render();
        }
      });
    });

    document.getElementById('confirm-adjust2')?.addEventListener('click', () => {
      const result = applyModifierEffect(state, index, { adjustments: pending });
      if (!result.ok) return alert(result.message);
      checkPinMatches(state);
      handlePostModifier();
    });
  }

  if (effect === 'fix') {
    document.querySelectorAll('.chip[data-color]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const result = applyModifierEffect(state, index, { color: chip.dataset.color });
        if (!result.ok) return alert(result.message);
        checkPinMatches(state);
        handlePostModifier();
      });
    });
  }

  if (effect === 'fixAdjust') {
    if (modifierSelection.step === 'adjust') {
      let adjustColor = null;
      const deltaRow = document.getElementById('fix-adjust-delta');

      document.querySelectorAll('#fix-adjust-pins .chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          document.querySelectorAll('#fix-adjust-pins .chip').forEach((c) => c.classList.remove('chip--active'));
          chip.classList.add('chip--active');
          adjustColor = chip.dataset.color;
          deltaRow?.classList.remove('hidden');
        });
      });

      deltaRow?.querySelectorAll('[data-delta]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!adjustColor) return;
          const result = applyModifierEffect(state, index, {
            fixColor: modifierSelection.fixColor,
            adjustColor,
            delta: Number(btn.dataset.delta),
          });
          if (!result.ok) return alert(result.message);
          checkPinMatches(state);
          handlePostModifier();
        });
      });
    } else {
      document.querySelectorAll('#fix-adjust-fix .chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          const fixColor = chip.dataset.color;
          const otherUnfixed = state.pins.filter((p) => !p.fixed && p.color !== fixColor);

          if (otherUnfixed.length === 0) {
            const result = applyModifierEffect(state, index, { fixColor });
            if (!result.ok) return alert(result.message);
            checkPinMatches(state);
            handlePostModifier();
            return;
          }

          modifierSelection.fixColor = fixColor;
          modifierSelection.step = 'adjust';
          render();
        });
      });
    }
  }
}

function handlePostModifier() {
  if (isLockOpen(state)) {
    state.status = 'success';
    state.phase = 'done';
    state.log.push({ type: 'success', text: 'Замок вскрыт!' });
  }
  modifierSelection = null;
  render();
}

function bindSetupEvents() {
  const lockSelect = document.getElementById('lock-select');
  const preview = document.getElementById('lock-preview');

  const updatePreview = () => {
    preview.innerHTML = renderLockPreview(lockSelect.value);
  };
  updatePreview();
  lockSelect?.addEventListener('change', updatePreview);

  document.getElementById('start-btn')?.addEventListener('click', () => {
    const lock = PRESET_LOCKS.find((l) => l.id === Number(lockSelect.value));
    const skill = Number(document.getElementById('skill-select').value);
    state = createLockState(lock, skill);
    render();
  });
}

function bindGameEvents() {
  document.getElementById('reset-btn')?.addEventListener('click', resetSession);
  document.getElementById('reset-btn-inline')?.addEventListener('click', resetSession);

  document.getElementById('roll-btn')?.addEventListener('click', handleRoll);

  document.getElementById('skip-modifiers-btn')?.addEventListener('click', () => {
    finishModifierPhase(state);
    render();
  });

  document.getElementById('resolve-btn')?.addEventListener('click', () => {
    finishModifierPhase(state);
    render();
  });

  document.getElementById('continue-btn')?.addEventListener('click', () => {
    continueLockpicking(state);
    render();
  });

  document.getElementById('abort-btn')?.addEventListener('click', resetSession);
}

async function handleRoll() {
  if (rolling || !state || state.phase !== 'ready') return;
  rolling = true;

  performRoll(state);

  const lockContainer = document.getElementById('lock-dice');
  const modContainer = document.getElementById('modifier-dice');

  render();
  const lockEl = document.getElementById('lock-dice');
  const modEl = document.getElementById('modifier-dice');

  await Promise.all([
    animateRoll(lockEl, state.lockDice, { duration: 750 }),
    state.modifierDice.length > 0
      ? animateRoll(modEl, state.modifierDice, { duration: 850 })
      : Promise.resolve(),
  ]);

  rolling = false;
  render();
}

function resetSession() {
  state = null;
  modifierSelection = null;
  rolling = false;
  render();
}

render();
