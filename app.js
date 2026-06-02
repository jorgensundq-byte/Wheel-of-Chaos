const DEFAULT_PACKS = [
  { id: '4ed', name: '4th Edition', image: 'assets/packs/4th-edition.webp', builtIn: true },
  { id: 'all', name: 'Alliances', image: 'assets/packs/alliances.webp', builtIn: true },
  { id: 'chr', name: 'Chronicles', image: 'assets/packs/chronicles.webp', builtIn: true },
  { id: 'tmp', name: 'Tempest', image: 'assets/packs/tempest.webp', builtIn: true },
  { id: 'vis', name: 'Visions', image: 'assets/packs/visions.webp', builtIn: true },
];

const STORAGE_KEY = 'dragon-vault-concept-v1';

const app = document.getElementById('app');
const stage = document.getElementById('stage');
const packList = document.getElementById('packList');
const spinBtn = document.getElementById('spinBtn');
const winnerName = document.getElementById('winnerName');
const selectedCount = document.getElementById('selectedCount');
const searchInput = document.getElementById('searchInput');
const addPackBtn = document.getElementById('addPackBtn');
const addDialog = document.getElementById('addDialog');
const customName = document.getElementById('customName');
const customFile = document.getElementById('customFile');
const saveCustomBtn = document.getElementById('saveCustomBtn');

let state = loadState();
let spinning = false;
let angle = 0;
let currentStagePacks = [];
let rafId = null;

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.packs) && Array.isArray(saved.selectedIds)) {
      const custom = saved.packs.filter(pack => !pack.builtIn);
      const packs = [...DEFAULT_PACKS, ...custom];
      const selectedIds = saved.selectedIds.filter(id => packs.some(pack => pack.id === id));
      return { packs, selectedIds: selectedIds.length ? selectedIds : DEFAULT_PACKS.map(pack => pack.id) };
    }
  } catch {}
  return { packs: DEFAULT_PACKS, selectedIds: DEFAULT_PACKS.map(pack => pack.id) };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function selectedPacks() {
  return state.selectedIds.map(id => state.packs.find(pack => pack.id === id)).filter(Boolean);
}

function render() {
  renderTray();
  renderStage(selectedPacks());
  updateSpinState();
}

function renderTray() {
  const query = searchInput.value.trim().toLowerCase();
  const selected = new Set(state.selectedIds);
  const packs = state.packs.filter(pack => pack.name.toLowerCase().includes(query));
  selectedCount.textContent = `${selected.size} selected`;

  packList.innerHTML = packs.map(pack => `
    <button class="tray-card ${selected.has(pack.id) ? 'selected' : ''}" data-id="${pack.id}" type="button">
      <img src="${pack.image}" alt="${escapeHtml(pack.name)}" />
      <span>${escapeHtml(pack.name)}</span>
    </button>
  `).join('');

  packList.querySelectorAll('.tray-card').forEach(card => {
    card.addEventListener('click', () => {
      if (spinning) return;
      const id = card.dataset.id;
      if (state.selectedIds.includes(id)) {
        state.selectedIds = state.selectedIds.filter(value => value !== id);
      } else {
        state.selectedIds.push(id);
      }
      saveState();
      winnerName.textContent = selectedPacks()[0]?.name || 'Ready';
      render();
    });
  });
}

function renderStage(packs) {
  currentStagePacks = packs;
  stage.innerHTML = packs.map((pack, index) => `
    <article class="stage-pack" data-index="${index}" aria-label="${escapeHtml(pack.name)}">
      <img src="${pack.image}" alt="${escapeHtml(pack.name)}" />
    </article>
  `).join('');
  layoutStage(angle);
}

function layoutStage(baseAngle) {
  const cards = [...stage.querySelectorAll('.stage-pack')];
  const count = cards.length || 1;
  const radiusX = Math.min(stage.clientWidth * 0.33, 410);
  const radiusY = Math.min(stage.clientHeight * 0.08, 28);

  cards.forEach((card, index) => {
    const theta = baseAngle + (index / count) * Math.PI * 2;
    const front = Math.cos(theta);
    const x = Math.sin(theta) * radiusX;
    const y = Math.abs(Math.sin(theta)) * radiusY;
    const depth = (front + 1) / 2;
    const scale = 0.56 + depth * 0.47;
    const opacity = 0.22 + depth * 0.78;
    const rotateY = -Math.sin(theta) * 34;
    const blur = (1 - depth) * 1.6;
    const brightness = 0.48 + depth * 0.68;

    card.style.zIndex = String(Math.round(depth * 1000));
    card.style.opacity = String(opacity);
    card.style.filter = `brightness(${brightness}) blur(${blur}px)`;
    card.style.transform = `translate3d(${x}px, ${y}px, ${-260 + depth * 260}px) rotateY(${rotateY}deg) scale(${scale})`;
    card.classList.toggle('center', Math.abs(Math.sin(theta)) < 0.18 && front > 0.78);
  });
}

function spin() {
  const packs = selectedPacks();
  if (spinning || packs.length < 2) return;

  spinning = true;
  app.classList.remove('revealed');
  app.classList.add('spinning');
  spinBtn.disabled = true;
  winnerName.textContent = 'The vault is choosing...';

  const winnerIndex = Math.floor(Math.random() * packs.length);
  const winner = packs[winnerIndex];

  const currentNormalized = normalizeAngle(angle);
  const targetFrontAngle = -((winnerIndex / packs.length) * Math.PI * 2);
  const turns = 7 + Math.floor(Math.random() * 3);
  const target = currentNormalized + turns * Math.PI * 2 + shortestForwardDistance(currentNormalized, targetFrontAngle);
  const start = performance.now();
  const duration = 6200;
  const startAngle = angle;

  cancelAnimationFrame(rafId);

  function frame(now) {
    const progress = Math.min((now - start) / duration, 1);
    const eased = easeOutCubic(progress);
    angle = startAngle + (target - startAngle) * eased;
    layoutStage(angle);

    if (progress < 1) {
      rafId = requestAnimationFrame(frame);
    } else {
      angle = target;
      layoutStage(angle);
      spinning = false;
      app.classList.remove('spinning');
      app.classList.add('revealed');
      winnerName.textContent = winner.name;
      spinBtn.disabled = false;
    }
  }

  rafId = requestAnimationFrame(frame);
}

function normalizeAngle(value) {
  const tau = Math.PI * 2;
  return ((value % tau) + tau) % tau;
}

function shortestForwardDistance(from, to) {
  const tau = Math.PI * 2;
  return ((to - from) % tau + tau) % tau;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function updateSpinState() {
  spinBtn.disabled = spinning || selectedPacks().length < 2;
}

function addCustomPack() {
  const name = customName.value.trim();
  const file = customFile.files?.[0];
  if (!name || !file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const pack = { id: `custom-${Date.now()}`, name, image: reader.result, builtIn: false };
    state.packs.push(pack);
    state.selectedIds.push(pack.id);
    saveState();
    customName.value = '';
    customFile.value = '';
    addDialog.close();
    render();
  };
  reader.readAsDataURL(file);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

spinBtn.addEventListener('click', spin);
searchInput.addEventListener('input', renderTray);
addPackBtn.addEventListener('click', () => addDialog.showModal());
saveCustomBtn.addEventListener('click', addCustomPack);
window.addEventListener('resize', () => layoutStage(angle));

render();
winnerName.textContent = selectedPacks()[0]?.name || 'Ready';
