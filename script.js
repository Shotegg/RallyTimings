const TARGETS = {
  west: { name: 'West', x: 594, y: 604, size: 2 },
  south: { name: 'South', x: 594, y: 594, size: 2 },
  east: { name: 'East', x: 604, y: 594, size: 2 },
  north: { name: 'North', x: 604, y: 604, size: 2 },
  castle: { name: 'Castle', x: 597, y: 597, size: 6 }
};
const DEFAULT_BUFFER_SECONDS = 15;
// Applied only when a specified arrival time is used; intentionally not shown in March time.
const HIDDEN_MARCH_SECONDS = 5 * 60;
const DEFAULT_SPEED_PERCENT = 25;
const DEFAULT_PET_DURATION_HOURS = 2;
const DEFAULT_PET_BONUS_PERCENT = 30;
const STORAGE_KEY = 'rally-timings-v2';
const $ = (selector) => document.querySelector(selector);
let activeTab = 'edit';
const players = $('#players');
const template = $('#player-template');

function utcTimeValue(date = new Date()) { return date.toISOString().slice(11, 19); }
function petDurationMs(row) { return Math.max(0, Number(row.querySelector('.pet-duration').value) || 0) * 60 * 60 * 1000; }
function petBonus(row) { return Math.max(0, Number(row.querySelector('.pet-bonus').value) || 0); }

function addPlayer(data = {}) {
  const row = template.content.firstElementChild.cloneNode(true);
  row.querySelector('.player-name').value = data.name || '';
  row.querySelector('.player-x').value = data.x ?? '';
  row.querySelector('.player-y').value = data.y ?? '';
  row.querySelector('.player-side').value = data.side === 'enemy' ? 'enemy' : 'ally';
  row.dataset.targets = JSON.stringify(data.targets || Object.fromEntries(Object.keys(TARGETS).map(target => [target, data.enabled !== false])));
  row.dataset.playerId = data.playerId || ''; 
  row.querySelector('.pet-duration').value = data.petDuration ?? DEFAULT_PET_DURATION_HOURS;
  row.querySelector('.pet-bonus').value = data.petBonus ?? DEFAULT_PET_BONUS_PERCENT;
  row.querySelector('.pet-countdown').value = data.petsUntil ? formatCountdown(Number(data.petsUntil) - Date.now()) : formatCountdown(petDurationMs(row));
  row.dataset.petsUntil = data.petsUntil || '';
  row.querySelector('.remove').addEventListener('click', () => { row.remove(); refreshAllianceFilters(); applyPlayerFilter(); save(); });
  row.querySelector('.player-name').addEventListener('input', () => { refreshAllianceFilters(); applyPlayerFilter(); });
  row.querySelector('.player-side').addEventListener('change', () => { applyPlayerFilter(); save(); });
  row.querySelector('.player-pets').addEventListener('change', (event) => {
    row.dataset.petsUntil = event.target.checked ? String(Date.now() + petDurationMs(row)) : '';
    updatePetRow(row); save();
  });
  row.querySelector('.pet-countdown').addEventListener('change', (event) => {
    const seconds = parseCountdown(event.target.value);
    if (seconds === null) { updatePetRow(row); return; }
    row.dataset.petsUntil = seconds ? String(Date.now() + seconds * 1000) : '';
    updatePetRow(row); save();
  });
  row.querySelectorAll('input, select').forEach((input) => input.addEventListener('input', save));
  players.append(row);
  refreshAllianceFilters();
  updatePetRow(row);
  enableDrag(row);
}

function getPlayers() {
  const now = Date.now();
  return [...players.rows].map((row) => {
    const petsUntil = Number(row.dataset.petsUntil) || 0;
    const petsActive = petsUntil > now;
    return {
      name: row.querySelector('.player-name').value.trim() || 'Unnamed player',
      x: row.querySelector('.player-x').value === '' ? NaN : Number(row.querySelector('.player-x').value),
      y: row.querySelector('.player-y').value === '' ? NaN : Number(row.querySelector('.player-y').value),
      side: row.querySelector('.player-side').value,
      targets: JSON.parse(row.dataset.targets),
      petsUntil: petsActive ? petsUntil : 0,
      petsActive,
      speed: DEFAULT_SPEED_PERCENT + (petsActive ? petBonus(row) : 0)
    };
  });
}

function playersForStorage() {
  return [...players.rows].map((row) => ({
    name: row.querySelector('.player-name').value,
    x: row.querySelector('.player-x').value,
    y: row.querySelector('.player-y').value,
    side: row.querySelector('.player-side').value,
    playerId: row.dataset.playerId,
    targets: JSON.parse(row.dataset.targets),
    petDuration: row.querySelector('.pet-duration').value,
    petBonus: row.querySelector('.pet-bonus').value,
    petsUntil: Number(row.dataset.petsUntil) || 0
  }));
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(getAppState()));
}

function getAppState() {
  return {
    arrival: $('#arrival-time').value,
    mode: $('input[name="calculation-mode"]:checked').value,
    bufferSeconds: $('#buffer-seconds').value,
    players: playersForStorage()
  };
}

function formatUtc(date) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(date) + ' UTC';
}

function arrivalFromTime(value) {
  const [hours, minutes, seconds = 0] = value.split(':').map(Number);
  const now = new Date();
  const arrival = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hours, minutes, seconds));
  if (arrival.getTime() <= now.getTime()) arrival.setUTCDate(arrival.getUTCDate() + 1);
  return arrival;
}

function formatCountdown(milliseconds) {
  const total = Math.max(0, Math.ceil(milliseconds / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function parseCountdown(value) {
  const match = /^(\d{1,3}):([0-5]\d):([0-5]\d)$/.exec(value.trim());
  return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) : null;
}

function updatePetRow(row) {
  const until = Number(row.dataset.petsUntil) || 0;
  const active = until > Date.now();
  const checkbox = row.querySelector('.player-pets');
  const countdown = row.querySelector('.pet-countdown');
  checkbox.checked = active;
  row.querySelector('.pet-status').textContent = active ? formatCountdown(until - Date.now()) : 'Off';
  if (document.activeElement !== countdown) countdown.value = active ? formatCountdown(until - Date.now()) : '00:00:00';
  row.classList.toggle('pets-active', active);
  if (!active) row.dataset.petsUntil = '';
}

function enableDrag(row) {
  row.addEventListener('dragstart', () => row.classList.add('dragging'));
  row.addEventListener('dragend', () => { row.classList.remove('dragging'); save(); });
}

function updateLiveDisplays() {
  $('#utc-clock').textContent = formatUtc(new Date()).replace(' UTC', '');
  [...players.rows].forEach(updatePetRow);
  if (activeTab !== 'edit') updateTargetPets();
}

function march(player) {
  const target = TARGETS[player.target];
  const sourceX = player.x + 1, sourceY = player.y + 1;
  const targetOffset = target.size / 2;
  const distance = Math.hypot((target.x + targetOffset) - sourceX, (target.y + targetOffset) - sourceY);
  const seconds = Math.ceil(5 + (distance * 1300 / (1300 + distance)) * 60 / (11 * (1 + player.speed / 100)));
  return { target, seconds };
}

function updateCalculationMode() {
  const bufferMode = $('input[name="calculation-mode"]:checked').value === 'buffer';
  $('#arrival-time').disabled = bufferMode;
  $('#buffer-seconds').disabled = !bufferMode;
}

function calculate() {
  const mode = $('input[name="calculation-mode"]:checked').value;
  const arrivalText = $('#arrival-time').value;
  const bufferInput = $('#buffer-seconds');
  const bufferSeconds = Number(bufferInput.value);
  if (mode === 'buffer' && (bufferInput.value === '' || !bufferInput.validity.valid || !Number.isInteger(bufferSeconds))) return alert('Enter a buffer between 0 and 86400 seconds.');
  let arrival = arrivalText ? arrivalFromTime(arrivalText) : null;
  const selectedSide = $('#target-side-filter').value;
  const output = getPlayers().filter(player => matchesPlayerFilter(selectedSide, player.side, player.name) && player.targets[activeTab] && Number.isFinite(player.x) && Number.isFinite(player.y)).map(player => ({ ...player, target: activeTab })).map(player => ({ ...player, ...march(player) }));
  if (mode === 'arrival' && (!arrivalText || Number.isNaN(arrival?.getTime()))) return alert('Enter a valid arrival time in UTC.');
  if (!output.length) return alert('No enabled players with coordinates match the selected filter.');
  for (const player of output) player.schedulingSeconds = player.seconds + (mode === 'arrival' ? HIDDEN_MARCH_SECONDS : 0);
  const arrivals = new Map();
  if (mode === 'buffer') {
    const firstDeparture = new Date(Date.now() + bufferSeconds * 1000);
    const groups = new Map();
    for (const player of output) {
      const group = groups.get(player.target.name) || [];
      group.push(player);
      groups.set(player.target.name, group);
    }
    for (const [target, group] of groups) {
      arrivals.set(target, new Date(firstDeparture.getTime() + Math.max(...group.map((player) => player.schedulingSeconds)) * 1000));
    }
    $('#result-lead').textContent = `Each target is timed independently. The longest march to each target starts at ${formatUtc(firstDeparture)} (now + ${bufferSeconds}s).`;
  } else {
    for (const player of output) arrivals.set(player.target.name, arrival);
    $('#result-lead').textContent = `Each target group uses the selected arrival time: ${formatUtc(arrival)}.`;
  }
  const resultRows = output.map((player) => {
    const start = new Date(arrivals.get(player.target.name).getTime() - player.schedulingSeconds * 1000);
    const petLabel = player.petsActive ? ' · Pets active' : '';
    return { start, html: `<tr><td>${escapeHtml(player.name)}<small class="result-note">${petLabel}</small></td><td>${player.target.name}</td><td>${player.seconds} sec</td><td class="start-time">${formatUtc(start)}</td></tr>` };
  }).sort((a, b) => a.start - b.start);
  $('#results-body').innerHTML = resultRows.map((result) => result.html).join('');
  $('.results').hidden = false;
  save();
}

function escapeHtml(value) { const div = document.createElement('div'); div.textContent = value; return div.innerHTML; }
function copyResults() {
  const text = [...$('#results-body').rows].map(row => {
    const [player, target, marchTime, time] = row.cells;
    const name = player.firstChild.textContent.trim().replace(/^\s*\[[^\[\]]+\]\s*/, '');
    return [name, time.textContent.trim(), target.textContent.trim(), marchTime.textContent.trim()].join(' | ');
  }).join('\n');
  navigator.clipboard.writeText(text).then(() => { $('#copy-results').textContent = 'Copied'; setTimeout(() => $('#copy-results').textContent = 'Copy', 1400); });
}

function allianceTag(name) {
  const match = /^\s*\[([^\[\]]+)\]/.exec(name);
  return match ? match[1].trim() : '';
}
function displayPlayerName(name, tag) {
  const cleanTag = typeof tag === 'string' ? tag.trim().replace(/^\[|\]$/g, '') : '';
  return cleanTag && !allianceTag(name) ? `[${cleanTag}]${name}` : name;
}
function matchesPlayerFilter(filter, side, name) {
  if (filter === 'all') return true;
  if (filter === 'ally' || filter === 'enemy') return side === filter;
  return filter.startsWith('alliance:') && allianceTag(name) === filter.slice('alliance:'.length);
}
function refreshAllianceFilters() {
  const tags = [...new Set([...players.rows].map(row => allianceTag(row.querySelector('.player-name').value)).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  for (const selector of ['#side-filter', '#target-side-filter']) {
    const select = $(selector);
    const previous = select.value;
    select.querySelectorAll('option[data-alliance]').forEach(option => option.remove());
    for (const tag of tags) {
      const option = document.createElement('option');
      option.value = `alliance:${tag}`;
      option.textContent = `[${tag}]`;
      option.dataset.alliance = 'true';
      select.append(option);
    }
    select.value = [...select.options].some(option => option.value === previous) ? previous : 'all';
  }
}
function applyPlayerFilter() {
  const query = $('#player-search').value.trim().toLowerCase();
  const side = $('#side-filter').value;
  [...players.rows].forEach((row) => {
    const name = row.querySelector('.player-name').value.toLowerCase();
    const rowSide = row.querySelector('.player-side').value;
    row.hidden = Boolean((query && !name.includes(query)) || !matchesPlayerFilter(side, rowSide, row.querySelector('.player-name').value));
  });
}

function replaceNames() {
  const find = $('#find-name').value;
  if (!find) return;
  const replacement = $('#replace-name').value;
  const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const expression = new RegExp(escaped, 'gi');
  [...players.rows].forEach((row) => {
    const input = row.querySelector('.player-name');
    input.value = input.value.replace(expression, replacement);
  });
  refreshAllianceFilters(); applyPlayerFilter(); save();
}

function exportData() {
  const blob = new Blob([JSON.stringify(getAppState(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = 'rally-timings.json'; link.click();
  URL.revokeObjectURL(url);
}

async function importData(file) {
  try {
    const state = JSON.parse(await file.text());
    if (!Array.isArray(state.players)) throw new Error('invalid');
    players.replaceChildren();
    $('#arrival-time').value = state.arrival?.slice(-8) || utcTimeValue();
    $('#buffer-seconds').value = state.bufferSeconds ?? DEFAULT_BUFFER_SECONDS;
    document.querySelector(`input[name="calculation-mode"][value="${state.mode || 'arrival'}"]`).checked = true;
    state.players.forEach((player) => addPlayer(player));
    updateCalculationMode(); applyPlayerFilter(); save();
  } catch { alert('This is not a valid Rally Timings export file.'); }
}

function restoreMissingPlayerRows() {
  if (players.rows.length) return;
  try {
    const state = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!Array.isArray(state?.players) || !state.players.length) return;
    state.players.forEach(player => addPlayer(player));
    applyPlayerFilter();
  } catch (error) {
    console.error('Could not restore saved players:', error);
  }
}

function selectTab(tab) {
  restoreMissingPlayerRows();
  activeTab = tab;
  document.querySelectorAll('.tab').forEach(button => {
    const selected = button.dataset.tab === tab;
    button.classList.toggle('active', selected);
    if (selected) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
  });
  document.querySelectorAll('.edit-only').forEach(section => section.hidden = tab !== 'edit');
  $('.target-overview').hidden = tab === 'edit';
  $('.timing-card').hidden = tab === 'edit';
  $('.results').hidden = true;
  if (tab === 'edit') return;
  const target = TARGETS[tab];
  $('#target-title').textContent = target.name;
  $('#target-info').textContent = `Target coordinates: ${target.x}, ${target.y} \u00b7 ${target.size}\u00d7${target.size}`;
  const group = getPlayers();
  $('#target-players').innerHTML = group.map((player, index) => {
    const valid = Number.isFinite(player.x) && Number.isFinite(player.y);
    const duration = valid ? `${march({ ...player, target: tab }).seconds} sec` : 'Missing coordinates';
    return `<tr><td>${escapeHtml(player.name)}</td><td>${player.side === 'enemy' ? 'Enemy' : 'Ally'}</td><td>${valid ? `${player.x}, ${player.y}` : '?'}</td><td class="target-march">${duration}</td><td><label class="pet-toggle"><input class="target-pet" type="checkbox" data-pet-index="${index}" ${player.petsActive ? 'checked' : ''} aria-label="Toggle pets"><span class="target-pet-status">${player.petsActive ? formatCountdown(player.petsUntil - Date.now()) : 'Off'}</span></label></td><td><label class="enabled-toggle"><input type="checkbox" data-player-index="${index}" ${player.targets[tab] ? 'checked' : ''} aria-label="Include player for ${target.name}"><span>${player.targets[tab] ? 'On' : 'Off'}</span></label></td></tr>`;
  }).join('');
  $('#target-players').querySelectorAll('[data-player-index]').forEach(input => input.addEventListener('change', () => {
    const row = players.rows[Number(input.dataset.playerIndex)];
    const targets = JSON.parse(row.dataset.targets); targets[tab] = input.checked; row.dataset.targets = JSON.stringify(targets);
    input.nextElementSibling.textContent = input.checked ? 'On' : 'Off'; $('.results').hidden = true; save();
  }));
  $('#target-players').querySelectorAll('[data-pet-index]').forEach(input => input.addEventListener('change', () => {
    const row = players.rows[Number(input.dataset.petIndex)];
    row.querySelector('.player-pets').checked = input.checked;
    row.querySelector('.player-pets').dispatchEvent(new Event('change'));
    $('.results').hidden = true; updateTargetPets();
  }));
  $('#target-empty').hidden = group.length > 0;
  applyTargetSideFilter();
}
function applyTargetSideFilter() {
  const side = $('#target-side-filter').value;
  const group = getPlayers();
  $('#target-players').querySelectorAll('tr').forEach((row, index) => {
    const player = group[index];
    row.hidden = !player || !matchesPlayerFilter(side, player.side, player.name);
  });
}
$('#target-side-filter').addEventListener('change', () => { applyTargetSideFilter(); $('.results').hidden = true; });
document.querySelectorAll('.tab').forEach(button => button.addEventListener('click', () => selectTab(button.dataset.tab)));

function updateTargetPets() {
  const group = getPlayers();
  document.querySelectorAll('#target-players [data-pet-index]').forEach(input => {
    const player = group[Number(input.dataset.petIndex)];
    if (!player) return;
    if (input.checked && !player.petsActive) $('.results').hidden = true;
    input.checked = player.petsActive;
    input.nextElementSibling.textContent = player.petsActive ? formatCountdown(player.petsUntil - Date.now()) : 'Off';
    const cell = input.closest('tr').querySelector('.target-march');
    cell.textContent = Number.isFinite(player.x) && Number.isFinite(player.y) ? `${march({ ...player, target: activeTab }).seconds} sec` : 'Missing coordinates';
  });
}

function rankingRows(payload) {
  const seen = new Set();
  function visit(value) {
    if (!value || typeof value !== 'object' || seen.has(value)) return [];
    seen.add(value);
    if (Array.isArray(value)) {
      if (value.some(row => row && typeof row === 'object' && (row.governor_id || row.fid))) return value;
      for (const item of value) { const result = visit(item); if (result.length) return result; }
    } else {
      for (const key of ['mystic_trial', 'boards', 'ranks', 'entries', 'players', 'leaderboard', 'board', 'data', 'rows']) {
        const result = visit(value[key]); if (result.length) return result;
      }
      for (const item of Object.values(value)) { const result = visit(item); if (result.length) return result; }
    }
    return [];
  }
  return visit(payload);
}
$('#worker-url').value = localStorage.getItem('rallyWorkerUrl') ?? 'https://aged-voice-f694.soterpapadakis-rallytimings.workers.dev';
$('#worker-url').addEventListener('change', () => localStorage.setItem('rallyWorkerUrl', $('#worker-url').value.trim()));
$('#load-mightpulse').addEventListener('click', async () => {
  const status = $('#integration-status');
  const key = $('#mightpulse-key').value.trim();
  const kingdom = $('#kingdom-id').value.trim();
  const side = $('#import-side').value;
  const workerUrl = $('#worker-url').value.trim().replace(/\/$/, '');
  if (workerUrl) {
    try { const url = new URL(workerUrl); if (url.protocol !== 'https:' || !url.hostname.endsWith('.workers.dev') || url.pathname !== '/' || url.search || url.hash) throw new Error(); }
    catch { status.textContent = 'Enter a valid HTTPS workers.dev URL.'; return; }
    localStorage.setItem('rallyWorkerUrl', workerUrl);
  } else if (!['localhost', '127.0.0.1'].includes(location.hostname)) { status.textContent = 'Enter your Cloudflare Worker URL to connect to MightPulse.'; return; }
  if (!key || !/^\d+$/.test(kingdom)) { status.textContent = 'Enter your MightPulse API key and a numeric kingdom ID.'; return; }
  status.textContent = 'Loading players?'; $('#mightpulse-preview').replaceChildren();
  const request = async path => {
    const response = await fetch(`${workerUrl}/mightpulse/v1${path}`, { headers: { Authorization: `Bearer ${key}` } });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || body.message || `Request failed (${response.status})`);
    return body;
  };
  try {
    const ranking = await request(`/kingdoms/${encodeURIComponent(kingdom)}/ranks?board=mystic_trial&limit=20`);
    const ranked = rankingRows(ranking).slice(0, 20);
    const ids = ranked.map(player => player.governor_id || player.fid).filter(Boolean);
    if (!ids.length) { status.textContent = 'No ranked players with governor IDs found.'; return; }
    const details = await request(`/players?ids=${encodeURIComponent(ids.join(','))}&include=base`);
    const byId = new Map((details.players || []).map(entry => [String(entry.governor_id || entry.fid || entry.player?.governor_id), entry.player || entry]));
    const candidates = ranked.filter(rank => rank.governor_id || rank.fid).map(rank => {
      const id = String(rank.governor_id || rank.fid); const player = byId.get(id) || {};
      const coord = value => value == null || value === '' || !Number.isFinite(Number(value)) ? '' : Number(value);
      const name = player.nick_name || rank.nick_name || `Player ${id}`;
      const tag = player.alliance?.abbr || player.alliance_abbr || rank.alliance?.abbr || rank.alliance_abbr || '';
      return { playerId: id, name: displayPlayerName(name, tag), allianceTag: tag, x: coord(player.x), y: coord(player.y), fresh: player.fresh ?? details.fresh };
    });
    status.textContent = `Select ${side === 'ally' ? 'allies' : 'enemies'} to add. Existing players with the same ID and side are skipped.`;
    const box = $('#mightpulse-preview');
    box.innerHTML = candidates.map((player, index) => `<label class="candidate"><input type="checkbox" value="${index}" checked><span>${escapeHtml(player.name)} ? ${player.x === '' ? '?' : player.x}, ${player.y === '' ? '?' : player.y}${player.fresh === false ? ' ? cached' : ''}</span></label>`).join('') + '<button type="button" class="button secondary" id="add-candidates">Add selected players</button>';
    $('#add-candidates').addEventListener('click', () => {
      let added = 0, skipped = 0, tagged = 0;
      [...box.querySelectorAll('input:checked')].forEach(input => {
        const player = candidates[Number(input.value)];
        const existing = [...players.rows].find(row => row.dataset.playerId === player.playerId && row.querySelector('.player-side').value === side);
        if (existing) {
          const nameInput = existing.querySelector('.player-name');
          const updated = displayPlayerName(nameInput.value, player.allianceTag);
          if (updated !== nameInput.value) { nameInput.value = updated; tagged++; }
          skipped++; return;
        }
        addPlayer({ ...player, side }); added++;
      });
      refreshAllianceFilters(); save(); applyPlayerFilter(); box.replaceChildren(); status.textContent = `Added ${added} player(s); skipped ${skipped} already present; added alliance tags to ${tagged} existing player(s).`;
    });
  } catch (error) { status.textContent = `Could not load players: ${error.message}. Check the Worker URL, key, kingdom and network connection.`; }
});

$('#add-player').addEventListener('click', () => addPlayer());
$('#calculate').addEventListener('click', calculate);
$('#copy-results').addEventListener('click', copyResults);
$('#arrival-time').addEventListener('input', save);
$('#buffer-seconds').addEventListener('input', save);
$('#player-search').addEventListener('input', applyPlayerFilter);
$('#side-filter').addEventListener('change', applyPlayerFilter);
$('#replace-all').addEventListener('click', replaceNames);
$('#export-data').addEventListener('click', exportData);
$('#import-data').addEventListener('click', () => $('#import-file').click());
$('#import-file').addEventListener('change', (event) => { if (event.target.files[0]) importData(event.target.files[0]); event.target.value = ''; });
document.querySelectorAll('input[name="calculation-mode"]').forEach((input) => input.addEventListener('change', () => { updateCalculationMode(); save(); }));
$('#clear-all').addEventListener('click', () => { if (confirm('Remove all players?')) { players.replaceChildren(); refreshAllianceFilters(); localStorage.removeItem(STORAGE_KEY); $('.results').hidden = true; } });

const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || localStorage.getItem('rally-timings-v1') || 'null');
$('#arrival-time').value = saved?.arrival?.slice(-8) || utcTimeValue();
$('#buffer-seconds').value = saved?.bufferSeconds ?? DEFAULT_BUFFER_SECONDS;
document.querySelector(`input[name="calculation-mode"][value="${saved?.mode || 'arrival'}"]`).checked = true;
(saved?.players?.length ? saved.players : [{ name: '', x: 610, y: 620, target: 'west' }]).forEach((player) => addPlayer({ ...player, target: player.target || saved?.target || 'west' }));
players.addEventListener('dragover', (event) => {
  event.preventDefault();
  const dragging = players.querySelector('.dragging');
  if (!dragging) return;
  const after = [...players.querySelectorAll('tr:not(.dragging)')].find((row) => event.clientY < row.getBoundingClientRect().top + row.getBoundingClientRect().height / 2);
  players.insertBefore(dragging, after || null);
});
updateCalculationMode();
updateLiveDisplays();
setInterval(updateLiveDisplays, 250);
