const PIP_PATTERNS = {
  1: [[1, 1]],
  2: [
    [0, 0],
    [2, 2],
  ],
  3: [
    [0, 0],
    [1, 1],
    [2, 2],
  ],
  4: [
    [0, 0],
    [0, 2],
    [2, 0],
    [2, 2],
  ],
  5: [
    [0, 0],
    [0, 2],
    [2, 0],
    [2, 2],
    [1, 1],
  ],
  6: [
    [0, 0],
    [0, 1],
    [0, 2],
    [2, 0],
    [2, 1],
    [2, 2],
  ],
};

export function createDieElement(value, options = {}) {
  const {
    color = null,
    type = 'lock',
    rolling = false,
    size = 'md',
    index = 0,
  } = options;

  const el = document.createElement('div');
  el.className = [
    'die',
    `die--${size}`,
    color ? `die--${color}` : '',
    type === 'modifier' ? 'die--modifier' : '',
    rolling ? 'die--rolling' : '',
  ]
    .filter(Boolean)
    .join(' ');

  el.dataset.value = value;
  el.style.animationDelay = `${index * 0.06}s`;

  const face = document.createElement('div');
  face.className = 'die__face';

  const grid = document.createElement('div');
  grid.className = 'die__pips';

  for (const [row, col] of PIP_PATTERNS[value] ?? PIP_PATTERNS[1]) {
    const pip = document.createElement('span');
    pip.className = 'die__pip';
    pip.style.gridRow = row + 1;
    pip.style.gridColumn = col + 1;
    grid.appendChild(pip);
  }

  face.appendChild(grid);
  el.appendChild(face);
  return el;
}

export async function animateRoll(container, diceData, options = {}) {
  const { duration = 700, onTick } = options;
  container.innerHTML = '';

  const elements = diceData.map((die, i) =>
    createDieElement(die.value, {
      color: die.color,
      type: die.type,
      rolling: true,
      index: i,
    }),
  );

  elements.forEach((el) => container.appendChild(el));

  const start = performance.now();
  const tickInterval = 80;

  return new Promise((resolve) => {
    let lastTick = start;

    function frame(now) {
      if (now - lastTick >= tickInterval) {
        lastTick = now;
        elements.forEach((el, i) => {
          const temp = Math.floor(Math.random() * 6) + 1;
          updateDieFace(el, temp);
        });
        onTick?.();
      }

      if (now - start < duration) {
        requestAnimationFrame(frame);
      } else {
        elements.forEach((el, i) => {
          el.classList.remove('die--rolling');
          updateDieFace(el, diceData[i].value);
        });
        resolve(elements);
      }
    }

    requestAnimationFrame(frame);
  });
}

export function updateDieFace(el, value) {
  el.dataset.value = value;
  const grid = el.querySelector('.die__pips');
  if (!grid) return;

  grid.innerHTML = '';
  for (const [row, col] of PIP_PATTERNS[value] ?? PIP_PATTERNS[1]) {
    const pip = document.createElement('span');
    pip.className = 'die__pip';
    pip.style.gridRow = row + 1;
    pip.style.gridColumn = col + 1;
    grid.appendChild(pip);
  }
}

export function renderStaticDice(container, diceData) {
  container.innerHTML = '';
  diceData.forEach((die, i) => {
    const el = createDieElement(die.value, {
      color: die.color,
      type: die.type,
      index: i,
    });
    container.appendChild(el);
  });
}
