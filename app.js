// ===== BOTOLA SCOUT — MAIN APP =====
// Author: Scout Analytics Platform
// Data: Botola Pro 25-26

// ===== DATA LOADER =====
let ALL_PLAYERS = [];
let filteredPlayers = [];
let visibleCount = 30;
let currentPage = 'home';
let previousPage = 'home';
let comparePlayerA = null;
let comparePlayerB = null;

// Country -> ISO code mapping for FlagCDN
const ISO_CODES = {
  'Morocco': 'ma', 'Algeria': 'dz', 'Tunisia': 'tn', 'Senegal': 'sn',
  'Ivory Coast': 'ci', 'Ghana': 'gh', 'Nigeria': 'ng', 'Cameroon': 'cm',
  'Mali': 'ml', 'Burkina Faso': 'bf', 'Guinea': 'gn', 'France': 'fr',
  'Spain': 'es', 'Portugal': 'pt', 'Brazil': 'br', 'Argentina': 'ar',
  'Belgium': 'be', 'Netherlands': 'nl', 'England': 'gb-eng', 'Italy': 'it',
  'Germany': 'de', 'Mauritania': 'mr', 'Gambia': 'gm', 'Guinea-Bissau': 'gw',
  'Egypt': 'eg', 'Libya': 'ly', 'Liberia': 'lr', 'Sierra Leone': 'sl',
  'Congo DR': 'cd', 'Togo': 'tg', 'Benin': 'bj', 'Gabon': 'ga',
  'Central African Republic': 'cf', 'Comoros': 'km', 'Somalia': 'so',
  'Angola': 'ao', 'Cape Verde': 'cv', 'Chad': 'td', 'Madagascar': 'mg'
};

const getFlag = (country) => {
  const code = ISO_CODES[country] || 'un';
  return `<img src="https://flagcdn.com/w40/${code}.png" class="flag-icon" alt="${country}" title="${country}">`;
};

// Position color mapping
const POS_COLORS = {
  'GK': { bg: 'var(--gradient-gk)', accent: 'var(--gk-color)' },
  'Defender': { bg: 'var(--gradient-def)', accent: 'var(--def-color)' },
  'Midfielder': { bg: 'var(--gradient-mid)', accent: 'var(--mid-color)' },
  'Attacker': { bg: 'var(--gradient-att)', accent: 'var(--att-color)' },
};

const POS_LABELS = { 'GK': 'GK', 'Defender': 'DEF', 'Midfielder': 'MID', 'Attacker': 'ATT' };

// Key stats per position type for card preview
const CARD_STATS = {
  'GK': [
    { key: 'Save rate, %', label: 'Save%' },
    { key: 'Exits per 90', label: 'Exits/90' },
    { key: 'Accurate long passes, %', label: 'LPass%' },
  ],
  'Defender': [
    { key: 'Defensive duels won, %', label: 'Def Duels' },
    { key: 'PAdj Interceptions', label: 'Intercept' },
    { key: 'Progressive passes per 90', label: 'Prog Pass' },
  ],
  'Midfielder': [
    { key: 'Progressive passes per 90', label: 'Prog Pass' },
    { key: 'Duels won, %', label: 'Duels Won' },
    { key: 'xA per 90', label: 'xA/90' },
  ],
  'Attacker': [
    { key: 'npxG per 90', label: 'xG/90' },
    { key: 'Successful dribbles, %', label: 'Dribbles' },
    { key: 'xA per 90', label: 'xA/90' },
  ],
};

// ===== LOAD DATA =====
async function loadData() {
  try {
    const resp = await fetch('data/all_players.json');
    const raw = await resp.json();
    ALL_PLAYERS = raw.map((p, i) => ({ ...p, _id: i }));
    
    // Update counters
    document.getElementById('count-gk').textContent = ALL_PLAYERS.filter(p => p._type === 'GK').length;
    document.getElementById('count-def').textContent = ALL_PLAYERS.filter(p => p._type === 'Defender').length;
    document.getElementById('count-mid').textContent = ALL_PLAYERS.filter(p => p._type === 'Midfielder').length;
    document.getElementById('count-att').textContent = ALL_PLAYERS.filter(p => p._type === 'Attacker').length;
    document.getElementById('total-count').textContent = ALL_PLAYERS.length;
    
    filteredPlayers = [...ALL_PLAYERS];
    
    // Initial UI state
    applyFilters();
    renderTopPlayers();
    renderTeamsCloud();

    // Hide loading overlay
    const overlay = document.getElementById('loading-overlay');
    if (overlay) {
      overlay.classList.add('fade-out');
      setTimeout(() => overlay.remove(), 1000);
    }
  } catch(e) {
    console.error('Error loading data:', e);
    const overlay = document.getElementById('loading-overlay');
    if (overlay) {
      document.querySelector('.loading-text').textContent = 'Erreur lors du chargement';
      document.querySelector('.loading-sub').textContent = 'Veuillez rafraîchir la page';
    }
  }
}

// ===== HELPER: get stat value as float =====
function getStat(player, key) {
  const val = parseFloat(player[key]);
  return isNaN(val) ? 0 : val;
}

// ===== PERFORMANCE CACHES =====
const peersCache = {};
const seasonalStatCache = {};
const scoreCache = {};

// ===== HELPER: get seasonal percentile (MEMOIZED) =====
function getSeasonalStat(player, key) {
  const cacheKey = `${player._id}_${key}`;
  if (seasonalStatCache[cacheKey] !== undefined) return seasonalStatCache[cacheKey];

  const type = player._type;
  const league = player['League'];
  const peerKey = `${type}_${league}`;
  
  if (!peersCache[peerKey]) {
    peersCache[peerKey] = ALL_PLAYERS.filter(p => p._type === type && p['League'] === league);
  }
  const peers = peersCache[peerKey];
  
  if (peers.length <= 1) {
    const val = getStat(player, key);
    seasonalStatCache[cacheKey] = val;
    return val;
  }
  
  const sorted = [...peers].sort((a,b) => getStat(a, key) - getStat(b, key));
  const rank = sorted.findIndex(p => p._id === player._id);
  
  if (rank === -1) {
    const val = getStat(player, key);
    seasonalStatCache[cacheKey] = val;
    return val;
  }
  
  const percentile = rank / (peers.length - 1 || 1);
  seasonalStatCache[cacheKey] = percentile;
  return percentile;
}

// ===== COMPUTE OVERALL SCORE (SEASONAL & MEMOIZED) =====
function computeScore(player) {
  if (scoreCache[player._id] !== undefined) return scoreCache[player._id];

  const type = player._type;
  let keys = [];
  if (type === 'GK') keys = ['Save rate, %', 'Exits per 90', 'Accurate long passes, %', 'Prevented goals per 90'];
  else if (type === 'Defender') keys = ['Defensive duels won, %', 'PAdj Interceptions', 'Aerial duels won, %', 'Progressive passes per 90'];
  else if (type === 'Midfielder') keys = ['Progressive passes per 90', 'Duels won, %', 'xA per 90', 'Passes per 90'];
  else keys = ['npxG per 90', 'Successful dribbles, %', 'xA per 90', 'Touches in box per 90'];
  
  const avg = keys.reduce((s, k) => s + getSeasonalStat(player, k), 0) / keys.length;
  const score = Math.round(avg * 100);
  scoreCache[player._id] = score;
  return score;
}
function hexToRgba(color, opacity) {
  let r, g, b;
  if (color.startsWith('var(')) {
    const varName = color.substring(4, color.length - 1);
    color = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  }
  if (color.startsWith('#')) {
    const hex = color.substring(1);
    if (hex.length === 3) {
      r = parseInt(hex[0] + hex[0], 16);
      g = parseInt(hex[1] + hex[1], 16);
      b = parseInt(hex[2] + hex[2], 16);
    } else {
      r = parseInt(hex.substring(0, 2), 16);
      g = parseInt(hex.substring(2, 4), 16);
      b = parseInt(hex.substring(4, 6), 16);
    }
  } else if (color.startsWith('rgb')) {
    const match = color.match(/\d+/g);
    if (match) [r, g, b] = match;
  } else {
    return `rgba(0, 229, 160, ${opacity})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

// ===== INITIALS AVATAR =====
function getInitials(name) {
  return name.split(' ').slice(0, 2).map(p => p[0] || '').join('').toUpperCase();
}

// ===== RENDER PLAYER CARD =====
function renderPlayerCard(player, index = 0) {
  const type = player._type;
  const colors = POS_COLORS[type] || POS_COLORS['Defender'];
  const stats = CARD_STATS[type] || CARD_STATS['Defender'];
  const score = computeScore(player);
  const flag = getFlag(player['Birth country']);
  const name = player['Player'] || 'Inconnu';
  const club = player['Team'] || '—';
  const age = player['Age'] && player['Age'] !== '0' ? player['Age'] + ' ans' : '';
  const pos = player['Position'] ? player['Position'].split(',')[0].trim() : type;

  const statHtml = stats.map(s => {
    const val = getStat(player, s.key);
    const pct = Math.round(val * 100);
    return `
      <div class="mini-stat">
        <div class="mini-stat-val" style="color:${colors.accent}">${pct}%</div>
        <div class="mini-stat-lbl">${s.label}</div>
      </div>`;
  }).join('');

  // Progress bar color based on score
  const barColor = score >= 70 ? 'var(--accent-green)' : score >= 45 ? 'var(--accent-blue)' : 'var(--accent-orange)';

  return `
  <div class="player-card" onclick="showPlayerDetail(${player._id})" style="animation-delay:${(index % 10) * 40}ms">
    <div class="card-country">${flag}</div>
    <div class="player-card-header">
      <div class="player-avatar" style="background:${colors.bg}">
        ${getInitials(name)}
      </div>
      <div class="player-info">
        <div class="player-name">${name}</div>
        <div class="player-club">${club}</div>
        ${age ? `<div class="player-age-badge" style="margin-top:4px">${age}</div>` : ''}
      </div>
    </div>
    <div class="pos-badge pos-${type}">${pos}</div>
    <div class="player-stats-mini">${statHtml}</div>
    <div class="progress-bar-mini">
      <div class="progress-fill" style="width:${score}%;background:${barColor}"></div>
    </div>
  </div>`;
}

// ===== RENDER PLAYERS GRID =====
function renderPlayersGrid() {
  const grid = document.getElementById('players-grid');
  const slice = filteredPlayers.slice(0, visibleCount);
  grid.innerHTML = slice.map((p, i) => renderPlayerCard(p, i)).join('');
  document.getElementById('results-count').textContent = filteredPlayers.length;
  document.getElementById('load-more-btn').style.display = filteredPlayers.length > visibleCount ? 'block' : 'none';
}

// ===== TOP PLAYERS =====
// ===== TOP PLAYERS =====
function renderTopPlayers() {
  const topTypes = ['GK', 'Defender', 'Midfielder', 'Attacker'];
  const grid = document.getElementById('top-players-grid');
  const season = document.getElementById('season-select').value;
  let html = '';

  topTypes.forEach(type => {
    const group = ALL_PLAYERS.filter(p => p._type === type && p['League'] === season);
    const top6 = group.sort((a, b) => computeScore(b) - computeScore(a)).slice(0, 6);
    const color = POS_COLORS[type]?.accent || '#fff';
    
    html += `
      <div style="grid-column: 1 / -1; margin-top: 32px; margin-bottom: 16px; display: flex; align-items: center; gap: 12px;">
        <h3 style="font-family:var(--font-display); font-size: 15px; font-weight: 900; text-transform: uppercase; color:${color}; letter-spacing: 2px;">Top 6 ${type}s</h3>
        <div style="flex:1; height:1px; background:linear-gradient(to right, ${color}30, transparent)"></div>
      </div>
      ${top6.map((p, i) => renderPlayerCard(p, i)).join('')}
    `;
  });
  
  grid.innerHTML = html;
}


// ===== TEAMS CLOUD =====
function renderTeamsCloud() {
  const teams = {};
  const season = document.getElementById('season-select').value;
  ALL_PLAYERS.filter(p => p['League'] === season).forEach(p => {
    const t = p['Team'] || 'Inconnu';
    teams[t] = (teams[t] || 0) + 1;
  });
  const sorted = Object.entries(teams).sort((a, b) => b[1] - a[1]);
  const cloud = document.getElementById('teams-cloud');
  cloud.innerHTML = sorted.map(([team, count]) =>
    `<div class="team-pill" onclick="filterByTeam('${team.replace(/'/g, "\\'")}')">${team} <span style="opacity:0.5;font-size:11px">${count}</span></div>`
  ).join('');
}

function filterByTeam(team) {
  navigateTo('players');
  document.getElementById('search-input').value = team;
  applyFilters();
}

// ===== FILTERS =====
let activeTypeFilter = 'all';

function applyFilters() {
  const q = document.getElementById('search-input').value.toLowerCase().trim();
  const sort = document.getElementById('sort-select').value;
  const season = document.getElementById('season-select').value;
  
  filteredPlayers = ALL_PLAYERS.filter(p => {
    const seasonMatch = p['League'] === season;
    if (!seasonMatch) return false;

    const typeMatch = activeTypeFilter === 'all' || p._type === activeTypeFilter;
    const searchMatch = !q ||
      (p['Player'] || '').toLowerCase().includes(q) ||
      (p['Team'] || '').toLowerCase().includes(q) ||
      (p['Position'] || '').toLowerCase().includes(q) ||
      (p['Birth country'] || '').toLowerCase().includes(q);
    return typeMatch && searchMatch;
  });

  // Update counters for the selected season only
  updateCounters(season);

  // Sort
  if (sort === 'goals') filteredPlayers.sort((a, b) => getStat(b, 'npxG per 90') - getStat(a, 'npxG per 90'));
  else if (sort === 'passes') filteredPlayers.sort((a, b) => getStat(b, 'Progressive passes per 90') - getStat(a, 'Progressive passes per 90'));
  else if (sort === 'duels') filteredPlayers.sort((a, b) => getStat(b, 'Duels won, %') - getStat(a, 'Duels won, %'));
  else if (sort === 'assists') filteredPlayers.sort((a, b) => getStat(b, 'xA per 90') - getStat(a, 'xA per 90'));
  else if (sort === 'score_desc') filteredPlayers.sort((a, b) => computeScore(b) - computeScore(a));
  else if (sort === 'age_asc') filteredPlayers.sort((a, b) => (parseFloat(a['Age']) || 99) - (parseFloat(b['Age']) || 99));
  else filteredPlayers.sort((a, b) => (a['Player'] || '').localeCompare(b['Player'] || ''));

  visibleCount = 30;
  renderPlayersGrid();
}

function updateCounters(season) {
  const currentSeasonPlayers = ALL_PLAYERS.filter(p => p['League'] === season);
  document.getElementById('count-gk').textContent = currentSeasonPlayers.filter(p => p._type === 'GK').length;
  document.getElementById('count-def').textContent = currentSeasonPlayers.filter(p => p._type === 'Defender').length;
  document.getElementById('count-mid').textContent = currentSeasonPlayers.filter(p => p._type === 'Midfielder').length;
  document.getElementById('count-att').textContent = currentSeasonPlayers.filter(p => p._type === 'Attacker').length;
  document.getElementById('total-count').textContent = currentSeasonPlayers.length;
}

// Filter chips
document.querySelectorAll('.chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    activeTypeFilter = chip.dataset.filter;
    applyFilters();
  });
});

document.getElementById('search-input').addEventListener('input', applyFilters);
document.getElementById('sort-select').addEventListener('change', applyFilters);

document.getElementById('load-more-btn').addEventListener('click', () => {
  visibleCount += 30;
  renderPlayersGrid();
});

// ===== NAVIGATION =====
function navigateTo(page, typeFilter = null) {
  previousPage = currentPage;
  currentPage = page;
  
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  
  const pageEl = document.getElementById(`page-${page}`);
  if (pageEl) pageEl.classList.add('active');
  
  const navEl = document.getElementById(`nav-${page}`);
  if (navEl) navEl.classList.add('active');
  
  window.scrollTo({ top: 0, behavior: 'smooth' });
  
  if (typeFilter && page === 'players') {
    activeTypeFilter = typeFilter;
    document.querySelectorAll('.chip').forEach(c => {
      c.classList.toggle('active', c.dataset.filter === typeFilter);
    });
    applyFilters();
  }
}

function goBack() {
  navigateTo(previousPage === 'detail' ? 'players' : (previousPage || 'players'));
}

document.querySelectorAll('.nav-link').forEach(link => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    navigateTo(link.dataset.page);
  });
});

// ===== PLAYER DETAIL =====
function showPlayerDetail(id) {
  const player = ALL_PLAYERS.find(p => p._id === id);
  if (!player) return;
  
  previousPage = currentPage;
  navigateTo('detail');
  
  const type = player._type;
  const colors = POS_COLORS[type] || POS_COLORS['Defender'];
  const score = computeScore(player);
  const flag = getFlag(player['Birth country']);
  const name = player['Player'] || 'Inconnu';
  const club = player['Team'] || '—';
  const age = player['Age'] && player['Age'] !== '0' ? player['Age'] + ' ans' : 'N/A';
  const pos = player['Position'] || type;
  const country = player['Birth country'] || '—';
  const currentSeason = player['League'];

  // 1. COLLECT HISTORY
  // Heuristic: same name and same birth country (or same age adjusted by year)
  const playerHistory = ALL_PLAYERS.filter(p => 
    (p['Player'] || '').toLowerCase() === name.toLowerCase() &&
    (p['Birth country'] === player['Birth country'])
  ).sort((a,b) => {
    const sA = a['League'].split(' ').pop();
    const sB = b['League'].split(' ').pop();
    return sA.localeCompare(sB);
  });

  // Calculate trajectory
  let trajectoryHtml = '';
  if (playerHistory.length > 1) {
    const prevScore = computeScore(playerHistory[playerHistory.length - 2]);
    const diff = score - prevScore;
    if (diff > 3) trajectoryHtml = `<span class="trajectory-badge traj-up"><i class="ph ph-trend-up"></i> EN ASCENSION</span>`;
    else if (diff < -3) trajectoryHtml = `<span class="trajectory-badge traj-peak" style="background:rgba(239, 68, 68, 0.1);color:#ef4444"><i class="ph ph-trend-down"></i> DÉCLIN</span>`;
    else if (score >= 75) trajectoryHtml = `<span class="trajectory-badge traj-peak"><i class="ph ph-crown"></i> PEAK PERFORMANCE</span>`;
    else trajectoryHtml = `<span class="trajectory-badge traj-stable"><i class="ph ph-equals"></i> STABLE</span>`;
  } else {
    trajectoryHtml = `<span class="trajectory-badge traj-up"><i class="ph ph-sparkle"></i> NOUVEAU PROFIL</span>`;
  }
  
  // 2. BUILD TABS & CONTENT
  const keyStats = getDetailStats(type);
  const statsHtml = keyStats.map(s => {
    const val = getStat(player, s.key);
    const pct = Math.round(val * 100);
    const barColor = pct >= 70 ? 'var(--accent-green)' : pct >= 45 ? 'var(--accent-blue)' : 'var(--accent-orange)';
    return `
    <div class="stat-row">
      <span class="stat-row-label">${s.label}</span>
      <div class="rank-bar">
        <div class="rank-bar-bg"><div class="rank-bar-fill" style="width:${pct}%;background:${barColor}"></div></div>
        <span class="rank-pct">${pct}<small>%</small></span>
      </div>
    </div>`;
  }).join('');

  const allStatKeys = Object.keys(player).filter(k => !['Player','Age','League','Position','Team','Birth country','_type','_id',''].includes(k));
  const allStatsHtml = allStatKeys.map(k => {
    const val = getStat(player, k);
    const pct = Math.round(val * 100);
    const bc = pct >= 70 ? 'var(--accent-green)' : pct >= 45 ? 'var(--accent-blue)' : 'var(--accent-orange)';
    return `
    <div class="all-stat-item">
      <div class="all-stat-name">${k}</div>
      <div class="all-stat-bar"><div class="all-stat-fill" style="width:${pct}%;background:${bc}"></div></div>
      <div class="all-stat-val" style="color:${bc}">${pct}%</div>
    </div>`;
  }).join('');

  const historyHtml = playerHistory.map(h => {
    const s = computeScore(h);
    const val = (s * 15).toFixed(0) + "0k €";
    return `
    <div class="timeline-item">
      <div class="timeline-season">${h['League']}</div>
      <div class="timeline-club">${h['Team']}</div>
      <div style="display:flex; justify-content:space-between; align-items:baseline">
        <div class="timeline-score" style="color:${s >= 70 ? 'var(--accent-green)' : 'var(--accent-blue)'}">${s}</div>
        <div style="font-size:11px; font-weight:700; color:var(--text-muted)">${val}</div>
      </div>
    </div>`;
  }).join('');

  const scoreColor = score >= 70 ? 'var(--accent-green)' : score >= 45 ? 'var(--accent-blue)' : 'var(--accent-orange)';

  document.getElementById('player-detail-content').innerHTML = `
  <div class="detail-hero">
    <div class="detail-avatar" style="background:${colors.bg}">${getInitials(name)}</div>
    <div>
      <div class="detail-name">${flag} ${name} ${trajectoryHtml}</div>
      <div style="color:var(--text-secondary);font-size:15px;margin-bottom:12px">${club}</div>
      <div class="detail-meta">
        <span class="detail-meta-pill pos-badge pos-${type}">${pos}</span>
        <span class="detail-meta-pill"><i class="ph ph-calendar"></i> ${age}</span>
        <span class="detail-meta-pill"><i class="ph ph-globe-hemisphere-west"></i> ${country}</span>
        <span class="detail-meta-pill"><i class="ph ph-trophy"></i> ${currentSeason}</span>
      </div>
    </div>
    <div>
      <div class="score-ring" style="border-color:${scoreColor};color:${scoreColor}">
        <div class="score-ring-val">${score}</div>
        <div class="score-ring-lbl">SCORE</div>
      </div>
    </div>
  </div>

  <div class="detail-sections">
    <div class="detail-section">
      <div class="detail-section-title"><i class="ph ph-chart-bar"></i> Métriques clés (percentile /90)</div>
      ${statsHtml}
      <div class="detail-section-title" style="margin-top:32px"><i class="ph ph-chart-line-up"></i> Trajectoire de performance</div>
      <div class="chart-wrapper">
        <canvas id="progressionChart"></canvas>
      </div>
    </div>
    <div class="detail-section">
      <div class="detail-section-title"><i class="ph ph-brain"></i> Profil analytique</div>
      ${renderAnalyticalProfile(player)}
      <div class="detail-section-title" style="margin-top:24px"><i class="ph ph-clock-counter-clockwise"></i> Historique des Saisons</div>
      <div class="career-timeline">
        ${historyHtml}
      </div>
    </div>
  </div>

  <div class="detail-full-section">
    <div class="detail-section-title"><i class="ph ph-presentation-chart"></i> Toutes les métriques</div>
    <div class="all-stats-grid">${allStatsHtml}</div>
  </div>
  
  <div class="actions-footer" style="display:flex;gap:12px;margin-top:24px;flex-wrap:wrap;padding-bottom:100px">
    <button class="btn-primary" onclick="startCompareWith(${id})"><i class="ph ph-scales"></i> Comparer</button>
    <button class="btn-secondary" onclick="showRadarFor(${id})"><i class="ph ph-broadcast"></i> Radar</button>
    <button class="btn-secondary" onclick="navigateTo('analyse'); selectAnalysePlayer(${id}); generateAnalyse()"><i class="ph ph-presentation-chart"></i> Analyse Stats</button>
    <button class="btn-secondary" onclick="navigateTo('rapport'); selectRapportPlayer(${id}); generateRapport()"><i class="ph ph-file-text"></i> Rapport</button>
    <button class="btn-secondary" onclick="navigateTo('verdict'); selectVerdictPlayer(${id}); generateVerdict()"><i class="ph ph-diamond"></i> Verdict Scout</button>
  </div>
  `;

  // Start chart rendering after DOM update
  setTimeout(() => renderProgressionChart(playerHistory, colors.accent), 50);
}

function renderProgressionChart(history, color) {
  const ctx = document.getElementById('progressionChart').getContext('2d');
  const labels = history.map(h => h['League'].split(' ').pop());
  const data = history.map(h => computeScore(h));

  new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: 'Score Global',
        data: data,
        borderColor: color,
        backgroundColor: hexToRgba(color, 0.1),
        borderWidth: 3,
        pointBackgroundColor: color,
        pointRadius: 6,
        fill: true,
        tension: 0.4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          min: 0, max: 100,
          grid: { color: 'rgba(255,255,255,0.05)' },
          ticks: { color: '#888', font: { size: 10 } }
        },
        x: {
          grid: { display: false },
          ticks: { color: '#888', font: { size: 10, weight: 700 } }
        }
      }
    }
  });
}

function getDetailStats(type) {
  const common = [
    { key: 'Passes per 90', label: 'Passes / 90' },
    { key: 'Progressive passes per 90', label: 'Passes progressives / 90' },
    { key: 'Duels won, %', label: 'Duels gagnés %' },
    { key: 'Aerial duels won, %', label: 'Duels aériens %' },
    { key: 'Fouls per 90', label: 'Fautes / 90' },
  ];
  const byType = {
    'GK': [
      { key: 'Save rate, %', label: 'Taux d\'arrêt %' },
      { key: 'Exits per 90', label: 'Sorties / 90' },
      { key: 'Prevented goals per 90', label: 'Buts prévenus / 90' },
      { key: 'Accurate long passes, %', label: 'Longs passes % précision' },
      { key: 'Conceded goals per 90', label: 'Buts encaissés / 90' },
    ],
    'Defender': [
      { key: 'Defensive duels won, %', label: 'Duels déf. gagnés %' },
      { key: 'PAdj Interceptions', label: 'Interceptions adj.' },
      { key: 'PAdj Sliding tackles', label: 'Tacles glissés adj.' },
      { key: 'Successful defensive actions per 90', label: 'Actions déf. réussies / 90' },
      { key: 'Progressive passes per 90', label: 'Passes progressives / 90' },
    ],
    'Midfielder': [
      { key: 'Progressive passes per 90', label: 'Passes progressives / 90' },
      { key: 'xA per 90', label: 'xA / 90' },
      { key: 'pAdj Tkl+Int per 90', label: 'Tkl+Int adj. / 90' },
      { key: 'Progressive runs per 90', label: 'Courses progressives / 90' },
      { key: 'Smart passes per 90', label: 'Passes intelligentes / 90' },
    ],
    'Attacker': [
      { key: 'npxG per 90', label: 'npxG / 90' },
      { key: 'Non-penalty goals per 90', label: 'Buts (hors penalty) / 90' },
      { key: 'Successful dribbles, %', label: 'Dribbles réussis %' },
      { key: 'Touches in box per 90', label: 'Touches surface / 90' },
      { key: 'xA per 90', label: 'xA / 90' },
    ],
  };
  return [...(byType[type] || []), ...common];
}

function renderAnalyticalProfile(player) {
  const type = player._type;
  const score = computeScore(player);
  
  const strengths = [];
  const weaknesses = [];
  
  const checkStat = (key, threshold = 0.65, label) => {
    const v = getStat(player, key);
    if (v >= threshold) strengths.push(label);
    else if (v < 0.35) weaknesses.push(label);
  };

  if (type === 'GK') {
    checkStat('Save rate, %', 0.65, '✅ Bon taux d\'arrêt');
    checkStat('Exits per 90', 0.65, '✅ Actif hors surface');
    checkStat('Accurate long passes, %', 0.65, '✅ Relance longue précise');
    checkStat('Prevented goals per 90', 0.65, '✅ Sauve des buts');
  } else if (type === 'Defender') {
    checkStat('Defensive duels won, %', 0.65, '✅ Duel défensif solide');
    checkStat('PAdj Interceptions', 0.65, '✅ Interceptions élevées');
    checkStat('Aerial duels won, %', 0.65, '✅ Fort aérialement');
    checkStat('Progressive passes per 90', 0.65, '✅ Relance progressive');
  } else if (type === 'Midfielder') {
    checkStat('Progressive passes per 90', 0.65, '✅ Passe progressive');
    checkStat('xA per 90', 0.65, '✅ Créateur de chances');
    checkStat('Duels won, %', 0.65, '✅ Physiquement dominant');
    checkStat('pAdj Tkl+Int per 90', 0.65, '✅ Pressing efficace');
  } else {
    checkStat('npxG per 90', 0.65, '✅ Dangereux devant le but');
    checkStat('Successful dribbles, %', 0.65, '✅ Dribbleur efficace');
    checkStat('Touches in box per 90', 0.65, '✅ Présent dans la surface');
    checkStat('xA per 90', 0.65, '✅ Passeur décisif');
  }

  const html = [];
  if (strengths.length) {
    html.push('<div style="margin-bottom:12px">');
    html.push('<div style="font-size:12px;color:var(--accent-green);font-weight:700;margin-bottom:8px;letter-spacing:0.5px">POINTS FORTS</div>');
    strengths.forEach(s => html.push(`<div style="font-size:13px;color:var(--text-primary);padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.04)">${s}</div>`));
    html.push('</div>');
  }
  if (weaknesses.length) {
    html.push('<div>');
    html.push('<div style="font-size:12px;color:var(--accent-orange);font-weight:700;margin-bottom:8px;letter-spacing:0.5px">POINTS FAIBLES</div>');
    weaknesses.forEach(w => html.push(`<div style="font-size:13px;color:var(--text-secondary);padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.04)">⚠️ ${w.replace('✅ ', '')}</div>`));
    html.push('</div>');
  }
  if (!strengths.length && !weaknesses.length) {
    html.push('<div style="color:var(--text-muted);font-size:13px">Profil équilibré — aucune dominante claire détectée.</div>');
  }
  
  return html.join('');
}

// ===== COMPARE =====
function startCompareWith(id) {
  const player = ALL_PLAYERS.find(p => p._id === id);
  if (!player) return;
  comparePlayerA = player;
  navigateTo('compare');
  updateSelectedSlot('a', player);
  renderCompare();
}

function setupCompareSearch(slot) {
  const input = document.getElementById(`compare-search-${slot}`);
  const dropdown = document.getElementById(`dropdown-${slot}`);
  
  input.addEventListener('input', () => {
    const q = input.value.toLowerCase().trim();
    if (!q) { dropdown.classList.remove('open'); return; }
    const matches = ALL_PLAYERS.filter(p =>
      (p['Player'] || '').toLowerCase().includes(q) ||
      (p['Team'] || '').toLowerCase().includes(q)
    ).slice(0, 8);
    dropdown.innerHTML = matches.map(p => `
      <div class="dropdown-item" onclick="selectComparePlayer('${slot}', ${p._id})">
        <div class="dropdown-item-name">${p['Player']} <span style="font-size:10px;opacity:0.6">${p['League'] || ''}</span></div>
        <div class="dropdown-item-sub">${p['Team']} · ${p._type} · ${p['Position'] ? p['Position'].split(',')[0] : ''}</div>
      </div>`).join('');
    dropdown.classList.toggle('open', matches.length > 0);
  });
  
  document.addEventListener('click', (e) => {
    if (!input.contains(e.target) && !dropdown.contains(e.target)) dropdown.classList.remove('open');
  });
}

function selectComparePlayer(slot, id) {
  const player = ALL_PLAYERS.find(p => p._id === id);
  if (!player) return;
  document.getElementById(`dropdown-${slot}`).classList.remove('open');
  document.getElementById(`compare-search-${slot}`).value = '';
  if (slot === 'a') comparePlayerA = player;
  else comparePlayerB = player;
  updateSelectedSlot(slot, player);
  renderCompare();
}

function updateSelectedSlot(slot, player) {
  const el = document.getElementById(`selected-${slot}`);
  const type = player._type;
  const colors = POS_COLORS[type] || POS_COLORS['Defender'];
  el.innerHTML = `
    <div style="display:flex;align-items:center;gap:16px;width:100%">
      <div class="player-avatar" style="background:${colors.bg};width:48px;height:48px;font-size:18px">${getInitials(player['Player'] || '?')}</div>
      <div>
        <div style="font-weight:700;font-size:15px">${player['Player']}</div>
        <div style="color:var(--text-secondary);font-size:13px;margin-top:4px">${player['Team']} · ${player['Position'] ? player['Position'].split(',')[0] : player._type}</div>
      </div>
      <div style="margin-left:auto;font-size:24px">${getFlag(player['Birth country'])}</div>
    </div>`;
}

function renderCompare() {
  if (!comparePlayerA || !comparePlayerB) return;
  const a = comparePlayerA, b = comparePlayerB;
  const result = document.getElementById('compare-result');
  
  const compareKeys = [
    { key: 'npxG per 90', label: 'xG / 90' },
    { key: 'xA per 90', label: 'xA / 90' },
    { key: 'Progressive passes per 90', label: 'Passes Progressives / 90' },
    { key: 'Progressive runs per 90', label: 'Courses Progressives / 90' },
    { key: 'Duels won, %', label: 'Duels gagnés %' },
    { key: 'Defensive duels won, %', label: 'Duels défensifs %' },
    { key: 'Aerial duels won, %', label: 'Duels aériens %' },
    { key: 'Successful dribbles, %', label: 'Dribbles réussis %' },
    { key: 'Touches in box per 90', label: 'Touches surface / 90' },
    { key: 'PAdj Interceptions', label: 'Interceptions adj.' },
    { key: 'Passes per 90', label: 'Passes / 90' },
    { key: 'Accurate short / medium passes, %', label: 'Court/Moyen Pass %' },
    { key: 'Accurate long passes, %', label: 'Long Pass %' },
    { key: 'Shot assists per 90', label: 'Shot Assists / 90' },
    { key: 'Fouls per 90', label: 'Fautes / 90' },
    { key: 'Save rate, %', label: 'Save rate %' },
    { key: 'Exits per 90', label: 'Sorties GK / 90' },
  ];

  const scoreA = computeScore(a), scoreB = computeScore(b);
  const colorA = POS_COLORS[a._type]?.accent || 'var(--accent-green)';
  const colorB = POS_COLORS[b._type]?.accent || 'var(--accent-blue)';

  const rowsHtml = compareKeys.map(s => {
    const va = getStat(a, s.key);
    const vb = getStat(b, s.key);
    const pa = Math.round(va * 100), pb = Math.round(vb * 100);
    const aWins = pa > pb;
    return `
    <div class="compare-row">
      <div style="text-align:right">
        <div class="${aWins ? 'winner' : 'loser'}" style="font-family:var(--font-display);font-size:16px;font-weight:700">${pa}%</div>
        ${aWins ? '<div style="font-size:11px;color:var(--accent-green)">▲</div>':  ''}
      </div>
      <div class="compare-key">${s.label}</div>
      <div>
        <div class="${!aWins && pa !== pb ? 'winner' : 'loser'}" style="font-family:var(--font-display);font-size:16px;font-weight:700">${pb}%</div>
        ${!aWins && pa !== pb ? '<div style="font-size:11px;color:var(--accent-green)">▲</div>' : ''}
      </div>
    </div>`;
  }).join('');

  result.innerHTML = `
  <div style="display:grid;grid-template-columns:1fr 60px 1fr;gap:8px;margin-bottom:24px;padding:20px;background:var(--bg-card);border:1px solid var(--border);border-radius:var(--radius-lg)">
    <div style="text-align:right">
      <div style="font-family:var(--font-display);font-size:22px;font-weight:800;color:${colorA}">${a['Player']}</div>
      <div style="font-size:13px;color:var(--text-muted)">${a['Team']}</div>
      <div style="font-size:36px;font-weight:900;color:${colorA};margin-top:8px">${scoreA}</div>
      <div style="font-size:11px;color:var(--text-muted)">score global</div>
    </div>
    <div style="display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-weight:900;font-size:24px;color:var(--text-muted)">VS</div>
    <div>
      <div style="font-family:var(--font-display);font-size:22px;font-weight:800;color:${colorB}">${b['Player']}</div>
      <div style="font-size:13px;color:var(--text-muted)">${b['Team']}</div>
      <div style="font-size:36px;font-weight:900;color:${colorB};margin-top:8px">${scoreB}</div>
      <div style="font-size:11px;color:var(--text-muted)">score global</div>
    </div>
  </div>
  <div class="compare-table-grid">${rowsHtml}</div>`;
}

setupCompareSearch('a');
setupCompareSearch('b');

// ===== RADAR CHART ENGINE (ADVANCED) =====
let radarPlayerA = null;
let radarPlayerB = null;
const radarCanvas = document.getElementById('radar-canvas');
const radarCtx = radarCanvas.getContext('2d');

const RADAR_PRESETS = {
  'default': {
    'GK':       { keys: ['Save rate, %', 'Exits per 90', 'Accurate long passes, %', 'Prevented goals per 90', 'Aerial duels won, %', 'Passes per 90'], labels: ['Save%','Sorties','Long Pass','Prévention','Aérien','Passes'] },
    'Defender': { keys: ['Defensive duels won, %', 'PAdj Interceptions', 'Aerial duels won, %', 'Progressive passes per 90', 'Duels won, %', 'Successful defensive actions per 90'], labels: ['Duel Déf.','Interc.','Aérien','Prog Pass','Duel%','Act. Déf.'] },
    'Midfielder':{ keys: ['Progressive passes per 90', 'xA per 90', 'Duels won, %', 'pAdj Tkl+Int per 90', 'Progressive runs per 90', 'Passes per 90'], labels: ['Prog Pass','xA','Duel%','Pressing','Prog Runs','Passes'] },
    'Attacker': { keys: ['npxG per 90', 'Successful dribbles, %', 'Touches in box per 90', 'xA per 90', 'Progressive runs per 90', 'Aerial duels won, %'], labels: ['xG','Dribbles','Surface','xA','Prog Runs','Aérien'] },
  },
  'attack': {
    'all': { keys: ['npxG per 90', 'xA per 90', 'Successful dribbles, %', 'Touches in box per 90', 'Progressive runs per 90', 'Shot assists per 90'], labels: ['npxG','xA','Dribbles','Surface','Prog Runs','Key Pass'] }
  },
  'defense': {
    'all': { keys: ['Defensive duels won, %', 'PAdj Interceptions', 'Aerial duels won, %', 'Successful defensive actions per 90', 'Duels won, %', 'Shots blocked per 90'], labels: ['Duel Déf','Interc','Aérien','Action Def','Physique','Blocks'] }
  },
  'passing': {
    'all': { keys: ['Passes per 90', 'Accurate passes, %', 'Progressive passes per 90', 'xA per 90', 'Accurate long passes, %', 'Smart passes per 90'], labels: ['Volume','Précision%','Prog Pass','xA','Long Pass','Vision'] }
  }
};

function getRadarConfig(player) {
  const preset = document.getElementById('radar-preset-select').value;
  const type = player._type;
  if (preset === 'default') return RADAR_PRESETS['default'][type] || RADAR_PRESETS['default']['Midfielder'];
  return RADAR_PRESETS[preset]['all'] || RADAR_PRESETS['default'][type];
}

function calculatePosAverage(type, league, keys) {
  const peers = ALL_PLAYERS.filter(p => p._type === type && p['League'] === league);
  if (peers.length === 0) return keys.map(() => 0.5);
  return keys.map(k => {
    // The average of percentiles is always 0.5, but we can calculate the actual average of the values in the JSON
    const vals = peers.map(p => getSeasonalStat(p, k));
    return vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
  });
}

function updateRadarMode() {
  const mode = document.getElementById('radar-mode-select').value;
  const slotB = document.getElementById('radar-slot-b');
  const searchBWrap = document.getElementById('radar-search-b-wrap');
  const labelB = document.getElementById('radar-label-b');

  if (mode === 'single') {
    slotB.style.display = 'none';
    radarPlayerB = null;
  } else if (mode === 'compare') {
    slotB.style.display = 'block';
    searchBWrap.style.display = 'block';
    labelB.textContent = 'Joueur B';
  } else if (mode === 'evolution') {
    slotB.style.display = 'block';
    searchBWrap.style.display = 'none';
    labelB.textContent = 'Ancienne Saison';
    if (radarPlayerA) {
      // Find same player in previous records
      const history = ALL_PLAYERS.filter(p => 
        (p['Player'] || '').toLowerCase() === (radarPlayerA['Player'] || '').toLowerCase() && 
        p['League'] !== radarPlayerA['League']
      ).sort((a,b) => {
        const sA = a['League'].split(' ').pop();
        const sB = b['League'].split(' ').pop();
        return sB.localeCompare(sA); // Recents first
      });
      if (history.length > 0) {
        radarPlayerB = history[0]; 
        showRadarInfo('b', radarPlayerB);
      } else {
        const infoB = document.getElementById('radar-player-info-b');
        if (infoB) infoB.innerHTML = '<div style="font-size:12px; color:var(--accent-orange); margin-top:8px">Aucun historique trouvé</div>';
        radarPlayerB = null;
      }
    }
  }
  refreshRadar();
}

function refreshRadar() {
  if (!radarPlayerA) return;
  drawRadarFull();
}

function drawRadarFull() {
  const playerA = radarPlayerA;
  const config = getRadarConfig(playerA);
  const n = config.keys.length;
  
  const W = radarCanvas.width, H = radarCanvas.height;
  const cx = W / 2, cy = H / 2;
  const r = Math.min(W, H) * 0.36;
  
  radarCtx.clearRect(0, 0, W, H);
  
  // 1. Grid
  for (let ring = 1; ring <= 5; ring++) {
    const rr = (r * ring) / 5;
    radarCtx.beginPath();
    for (let i = 0; i <= n; i++) {
      const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
      const x = cx + rr * Math.cos(angle), y = cy + rr * Math.sin(angle);
      i === 0 ? radarCtx.moveTo(x, y) : radarCtx.lineTo(x, y);
    }
    radarCtx.closePath();
    radarCtx.strokeStyle = 'rgba(255,255,255,0.06)';
    radarCtx.stroke();
  }
  for (let i = 0; i < n; i++) {
    const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
    radarCtx.beginPath(); radarCtx.moveTo(cx, cy);
    radarCtx.lineTo(cx + r * Math.cos(angle), cy + r * Math.sin(angle));
    radarCtx.strokeStyle = 'rgba(255,255,255,0.1)';
    radarCtx.stroke();
  }

  // 2. Average Layer (Seasonal benchmark)
  if (document.getElementById('radar-show-avg').checked) {
    const avgValues = calculatePosAverage(playerA._type, playerA['League'], config.keys);
    drawLayer(avgValues, 'rgba(255,255,255,0.1)', 'rgba(255,255,255,0.3)', true);
  }

  // 3. Player B Layer
  if (radarPlayerB) {
    const valuesB = config.keys.map(k => getSeasonalStat(radarPlayerB, k));
    drawLayer(valuesB, 'rgba(139, 92, 246, 0.2)', 'var(--accent-purple)', false);
  }

  // 4. Player A Layer
  const valuesA = config.keys.map(k => getSeasonalStat(playerA, k));
  const colorsA = POS_COLORS[playerA._type] || POS_COLORS['Defender'];
  drawLayer(valuesA, hexToRgba(colorsA.accent, 0.3), colorsA.accent, false);

  // 5. Labels & Values
  drawLabels(config.labels, config.keys, playerA, radarPlayerB);

  function drawLayer(values, fill, stroke, isDashed) {
    radarCtx.save();
    if (isDashed) radarCtx.setLineDash([5, 5]);
    radarCtx.beginPath();
    for (let i = 0; i < n; i++) {
      const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
      const rr = Math.max(0, r * values[i]);
      const x = cx + rr * Math.cos(angle), y = cy + rr * Math.sin(angle);
      i === 0 ? radarCtx.moveTo(x, y) : radarCtx.lineTo(x, y);
    }
    radarCtx.closePath();
    radarCtx.fillStyle = fill.startsWith('var') ? hexToRgba(fill, 0.2) : fill;
    radarCtx.fill();
    radarCtx.strokeStyle = stroke.startsWith('var') ? getComputedStyle(document.documentElement).getPropertyValue(stroke.replace('var(','').replace(')','')).trim() : stroke;
    radarCtx.lineWidth = isDashed ? 1.5 : 3;
    radarCtx.stroke();
    radarCtx.restore();
  }

  function drawLabels(labels, keys, pA, pB) {
    radarCtx.textAlign = 'center';
    radarCtx.textBaseline = 'middle';
    for (let i = 0; i < n; i++) {
      const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
      const x = cx + (r + 40) * Math.cos(angle), y = cy + (r + 40) * Math.sin(angle);
      
      radarCtx.font = '600 13px Inter, sans-serif';
      radarCtx.fillStyle = '#8b9ab1';
      radarCtx.fillText(labels[i], x, y);

      // Value A
      const vA = getSeasonalStat(pA, keys[i]);
      const xA = cx + (r * vA + 12) * Math.cos(angle), yA = cy + (r * vA + 12) * Math.sin(angle);
      radarCtx.font = '800 12px Space Grotesk';
      radarCtx.fillStyle = colorsA.accent;
      radarCtx.fillText(`${Math.round(vA*100)}`, xA, yA);

      // Value B
      if (pB) {
        const vB = getSeasonalStat(pB, keys[i]);
        const xB = cx + (r * vB - 12) * Math.cos(angle), yB = cy + (r * vB - 12) * Math.sin(angle);
        radarCtx.fillStyle = 'var(--accent-purple)';
        radarCtx.fillText(`${Math.round(vB*100)}`, xB, yB);
      }
    }
  }
}

function showRadarFor(id, slot = 'a') {
  const player = ALL_PLAYERS.find(p => p._id === id);
  if (!player) return;
  
  if (slot === 'a') {
    radarPlayerA = player;
    // Auto-update evolution mode if selected
    if (document.getElementById('radar-mode-select').value === 'evolution') updateRadarMode();
  } else {
    radarPlayerB = player;
  }

  navigateTo('radar');
  showRadarInfo(slot, player);
  document.getElementById('radar-empty').style.display = 'none';
  radarCanvas.style.display = 'block';
  refreshRadar();
}

function showRadarInfo(slot, player) {
  const type = player._type;
  const colors = POS_COLORS[type] || POS_COLORS['Defender'];
  const targetId = `radar-player-info-${slot}`;
  document.getElementById(targetId).innerHTML = `
    <div style="background:var(--bg-card); border:1px solid var(--border); border-radius:var(--radius-lg); padding:16px; margin-top:12px; position:relative">
      <div style="display:flex; align-items:center; gap:12px">
        <div class="player-avatar" style="background:${colors.bg}; width:40px; height:40px; font-size:14px">${getInitials(player['Player'] || '?')}</div>
        <div style="min-width:0">
          <div style="font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis">${player['Player']}</div>
          <div style="color:var(--text-secondary); font-size:11px">${player['Team']}</div>
        </div>
        <span style="margin-left:auto; font-size:16px">${getFlag(player['Birth country'])}</span>
      </div>
      <div style="display:flex; gap:6px; margin-top:10px">
        <span class="pos-badge pos-${type}" style="margin:0">${player['League'].split(' ').pop()}</span>
        <span class="pos-badge" style="background:var(--bg-glass); color:var(--text-muted); margin:0">${player['Position']?.split(',')[0]}</span>
      </div>
    </div>`;
}

// Search wiring
function setupRadarSearch(idInput, idDropdown, slot) {
  const inputEl = document.getElementById(idInput);
  const dropdownEl = document.getElementById(idDropdown);
  if (!inputEl || !dropdownEl) return;

  inputEl.addEventListener('input', () => {
    const q = inputEl.value.toLowerCase().trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (!q) { dropdownEl.classList.remove('open'); return; }
    
    let matches = ALL_PLAYERS.filter(p => {
      const name = (p['Player'] || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const team = (p['Team'] || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      return name.includes(q) || team.includes(q);
    });

    // If evolution mode, filter by same name but different season
    if (slot === 'b' && document.getElementById('radar-mode-select').value === 'evolution' && radarPlayerA) {
      const targetName = radarPlayerA['Player'];
      matches = matches.filter(p => p['Player'] === targetName && p['League'] !== radarPlayerA['League']);
    }

    matches = matches.slice(0, 10);
    
    if (matches.length > 0) {
      dropdownEl.innerHTML = matches.map(p => `
        <div class="dropdown-item" onclick="selectRadarPlayer('${slot}', ${p._id})">
          <div class="dropdown-item-name">${p['Player']} <span style="font-size:10px; opacity:0.6">${p['League']}</span></div>
          <div class="dropdown-item-sub">${p['Team']} · ${p._type}</div>
        </div>`).join('');
      dropdownEl.classList.add('open');
    } else {
      dropdownEl.innerHTML = '<div class="dropdown-item" style="color:var(--text-muted); cursor:default">Aucun résultat</div>';
      dropdownEl.classList.add('open');
    }
  });
}

setupRadarSearch('radar-search-a', 'radar-dropdown-a', 'a');
setupRadarSearch('radar-search-b', 'radar-dropdown-b', 'b');

function selectRadarPlayer(slot, id) {
  const dropdown = document.getElementById(`radar-dropdown-${slot}`);
  const input = document.getElementById(`radar-search-${slot}`);
  if (dropdown) dropdown.classList.remove('open');
  if (input) input.value = '';
  showRadarFor(id, slot);
}

document.addEventListener('click', (e) => {
  ['a', 'b'].forEach(slot => {
    const search = document.getElementById(`radar-search-${slot}`);
    const dropdown = document.getElementById(`radar-dropdown-${slot}`);
    if (search && dropdown && !search.contains(e.target) && !dropdown.contains(e.target)) {
      dropdown.classList.remove('open');
    }
  });
});

// Init
radarCanvas.style.display = 'none';

// ----- Global Listeners -----
document.getElementById('season-select').addEventListener('change', () => {
  applyFilters();
  renderTopPlayers();
  renderTeamsCloud();
});
// ===== EXPORT RADAR AS IMAGE =====
function exportRadar() {
  if (!radarPlayerA) return;
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = 800;
  tempCanvas.height = 800;
  const tctx = tempCanvas.getContext('2d');
  
  // Background
  tctx.fillStyle = '#0f172a';
  tctx.fillRect(0,0,800,800);
  
  // Title
  tctx.fillStyle = '#fff';
  tctx.font = '900 28px Space Grotesk';
  tctx.fillText('BOTOLA SCOUT — TACTICAL RADAR', 40, 60);
  
  tctx.fillStyle = 'rgba(255,255,255,0.4)';
  tctx.font = '400 14px Inter';
  tctx.fillText(`Saison ${radarPlayerA['League']} · ${new Date().toLocaleDateString()}`, 40, 85);

  // Draw actual radar (scaled)
  tctx.save();
  tctx.translate(100, 100);
  tctx.drawImage(radarCanvas, 0, 0, 600, 600);
  tctx.restore();
  
  // Player info
  tctx.fillStyle = '#fff';
  tctx.font = '700 24px Inter';
  tctx.fillText(radarPlayerA['Player'], 40, 740);
  tctx.fillStyle = '#3b82f6';
  tctx.fillText(radarPlayerA['Team'], 40, 770);
  
  const link = document.createElement('a');
  link.download = `radar_${radarPlayerA['Player'].replace(/ /g,'_')}.png`;
  link.href = tempCanvas.toDataURL('image/png');
  link.click();
}

// ===== CAREER SEARCH WIRING =====
function setupCareerSearch() {
  const input = document.getElementById('career-search');
  const dropdown = document.getElementById('career-dropdown');
  const btn = document.getElementById('generate-career-btn');
  if (!input) return;

  input.addEventListener('input', () => {
    const q = input.value.toLowerCase().trim();
    if (!q) { dropdown.classList.remove('open'); return; }
    const matches = ALL_PLAYERS.filter(p => (p['Player']||'').toLowerCase().includes(q)).slice(0,10);
    dropdown.innerHTML = matches.map(p => `
      <div class="dropdown-item" onclick="selectCareerPlayer(${p._id})">
        <div class="dropdown-item-name">${p['Player']} <span style="font-size:10px; opacity:0.6">${p['League']}</span></div>
        <div class="dropdown-item-sub">${p['Team']} · ${p._type}</div>
      </div>`).join('');
    dropdown.classList.toggle('open', matches.length > 0);
  });
}
let careerPlayer = null;
function selectCareerPlayer(id) {
  careerPlayer = ALL_PLAYERS.find(p => p._id === id);
  document.getElementById('career-search').value = careerPlayer['Player'];
  document.getElementById('career-dropdown').classList.remove('open');
  document.getElementById('generate-career-btn').disabled = false;
}
setupCareerSearch();

document.getElementById('sort-select').addEventListener('change', applyFilters);

// ===== INIT =====
loadData();

// ============================================================
// ===== RAPPORT TACTIQUE ENGINE =====
// ============================================================

let rapportPlayer = null;

// ---- Search wiring ----
const rapportSearchEl = document.getElementById('rapport-search');
const rapportDropdownEl = document.getElementById('rapport-dropdown');
const generateBtn = document.getElementById('generate-rapport-btn');

rapportSearchEl.addEventListener('input', () => {
  const q = rapportSearchEl.value.toLowerCase().trim();
  if (!q) { rapportDropdownEl.classList.remove('open'); return; }
  const matches = ALL_PLAYERS.filter(p =>
    (p['Player'] || '').toLowerCase().includes(q) ||
    (p['Team'] || '').toLowerCase().includes(q)
  ).slice(0, 10);
  rapportDropdownEl.innerHTML = matches.map(p => `
    <div class="dropdown-item" onclick="selectRapportPlayer(${p._id})">
      <div class="dropdown-item-name">${p['Player']} <span style="font-size:10px;opacity:0.6">${p['League'] || ''}</span></div>
      <div class="dropdown-item-sub">${p['Team']} · ${p._type} · ${p['Position'] ? p['Position'].split(',')[0] : ''}</div>
    </div>`).join('');
  rapportDropdownEl.classList.toggle('open', matches.length > 0);
});

document.addEventListener('click', (e) => {
  if (!rapportSearchEl.contains(e.target) && !rapportDropdownEl.contains(e.target))
    rapportDropdownEl.classList.remove('open');
});

function selectRapportPlayer(id) {
  rapportPlayer = ALL_PLAYERS.find(p => p._id === id);
  rapportDropdownEl.classList.remove('open');
  rapportSearchEl.value = rapportPlayer ? rapportPlayer['Player'] : '';
  generateBtn.disabled = !rapportPlayer;
}

// ---- Tactical role inference ----
function inferRole(player) {
  const type = player._type;
  const pos = (player['Position'] || '').toLowerCase();
  const progPass = getStat(player, 'Progressive passes per 90');
  const progRun  = getStat(player, 'Progressive runs per 90');
  const press    = getStat(player, 'pAdj Tkl+Int per 90');
  const xA       = getStat(player, 'xA per 90');
  const xG       = getStat(player, 'npxG per 90');
  const drib     = getStat(player, 'Successful dribbles, %');
  const defDuel  = getStat(player, 'Defensive duels won, %');
  const touches  = getStat(player, 'Touches in box per 90');
  const aerial   = getStat(player, 'Aerial duels won, %');
  const saveRate = getStat(player, 'Save rate, %');
  const exits    = getStat(player, 'Exits per 90');
  const longPass = getStat(player, 'Accurate long passes, %');

  if (type === 'GK') {
    if (exits > 0.65 && longPass > 0.65) return { role: 'Sweeper-Keeper', desc: 'libéro moderne — actif hors surface, relance propre' };
    if (saveRate > 0.70) return { role: 'Shot-Stopper', desc: 'gardien réflexes — priorité aux arrêts purs' };
    return { role: 'Gardien Classique', desc: 'profil traditionnel — solide sur la ligne' };
  }
  if (type === 'Defender') {
    if (pos.includes('cb') || pos.includes('lcb') || pos.includes('rcb')) {
      if (progPass > 0.65) return { role: 'Ball-Playing CB', desc: 'défenseur relanceur — sort proprement du bloc' };
      if (aerial > 0.70) return { role: 'Défenseur Aérien', desc: 'dominant dans les duels aériens et en couverture' };
      return { role: 'Défenseur Central', desc: 'axial classique — solide défensivement' };
    }
    if (progRun > 0.60 && xA > 0.50) return { role: 'Latéral Offensif', desc: 'wingback moderne — monte et croise' };
    if (defDuel > 0.65) return { role: 'Latéral Défensif', desc: 'arrière latéral discipliné — imperméable en 1v1' };
    return { role: 'Latéral', desc: 'profil équilibré — défend et relance' };
  }
  if (type === 'Midfielder') {
    if (pos.includes('dmf') || pos.includes('rdmf') || pos.includes('ldmf')) {
      if (progPass > 0.65) return { role: 'Régista', desc: 'meneur de jeu bas — distribue depuis le bloc médian' };
      if (press > 0.65) return { role: 'Sentinelle', desc: 'milieu défensif — récupérateur, fonceur, pressing intense' };
      return { role: 'Pivot Défensif', desc: 'double pivot — filtre les attaques, relance simple' };
    }
    if (xA > 0.65 && progPass > 0.60) return { role: 'Mezzala', desc: 'milieu intérieur — percute et crée depuis le demi-espace' };
    if (press > 0.65 && progRun > 0.55) return { role: 'Box-to-Box', desc: 'box-to-box — omniprésent, fait les courses, pressing haut' };
    if (progPass > 0.70 && press < 0.45) return { role: 'Meneur Classique', desc: 'organisateur — distribue, tempo, vision' };
    return { role: 'Milieu Central', desc: 'profil équilibré — polyvalent dans l\'entrejeu' };
  }
  // Attacker
  if (touches > 0.70 && aerial > 0.60) return { role: 'Avant-Centre Pivot', desc: 'numéro 9 classique — jeu dos au but, référence aérienne' };
  if (xG > 0.70 && drib < 0.40) return { role: 'Buteur Pur', desc: 'finisseur — arrive dans la surface, efficace devant le but' };
  if (drib > 0.65 && xA > 0.55) return { role: 'Ailier Percutant', desc: 'dribbleur et passeur — crée du danger en 1v1' };
  if (xA > 0.65 && xG < 0.50) return { role: 'Faux 9 / Ombre', desc: 'attaquant créateur — décrocche, associe, crée pour les autres' };
  if (progRun > 0.65) return { role: 'Attaquant de Profondeur', desc: 'exploite les espaces dans le dos, course en profondeur' };
  return { role: 'Attaquant', desc: 'profil offensif complet' };
}

// ---- System inference ----
function inferSystem(player) {
  const type = player._type;
  const pos = (player['Position'] || '').split(',').map(p => p.trim().toLowerCase());
  if (pos.some(p => ['lwb','rwb'].includes(p))) return '3-5-2 / 5-3-2';
  if (type === 'Defender' && pos.some(p => ['lb','rb'].includes(p))) return '4-3-3 / 4-2-3-1';
  if (type === 'Midfielder' && pos.some(p => p.includes('dmf'))) return '4-2-3-1 / 4-3-3';
  if (type === 'Attacker' && pos.some(p => ['lw','rw','lwf','rwf'].includes(p))) return '4-3-3 / 4-4-2';
  if (type === 'Attacker') return '4-3-3 / 4-2-3-1';
  if (type === 'Defender') return '4-3-3 / 3-5-2';
  return '4-3-3 / 4-2-3-1';
}

// ---- Heatmap zones ----
function buildHeatmapZones(player) {
  const type = player._type;
  const progPass = getStat(player, 'Progressive passes per 90');
  const progRun  = getStat(player, 'Progressive runs per 90');
  const touches  = getStat(player, 'Touches in box per 90');
  const defAct   = getStat(player, 'Successful defensive actions per 90');
  const inter    = getStat(player, 'PAdj Interceptions');
  const xG       = getStat(player, 'npxG per 90');
  const exits    = getStat(player, 'Exits per 90');
  const pos      = (player['Position'] || '').toLowerCase();

  // Grid: [row0=DEF, row1=MID, row2=ATT] × [col0=G, col1=C, col2=D]
  // We'll build 9 zones with intensity 0-1
  const zones = new Array(9).fill(0).map(() => ({ val: 0.1, label: '' }));

  const Z = {
    DEF_G: 0, DEF_C: 1, DEF_D: 2,
    MID_G: 3, MID_C: 4, MID_D: 5,
    ATT_G: 6, ATT_C: 7, ATT_D: 8,
  };

  if (type === 'GK') {
    zones[Z.DEF_C].val = 0.9 + exits * 0.1;
    zones[Z.DEF_G].val = 0.4;
    zones[Z.DEF_D].val = 0.4;
    zones[Z.MID_C].val = exits * 0.6;
  } else if (type === 'Defender') {
    if (pos.includes('lcb') || pos.includes('lb') || pos.includes('lwb')) {
      zones[Z.DEF_G].val = 0.85;
      zones[Z.MID_G].val = 0.4 + progRun * 0.5;
      zones[Z.DEF_C].val = 0.5;
    } else if (pos.includes('rcb') || pos.includes('rb') || pos.includes('rwb')) {
      zones[Z.DEF_D].val = 0.85;
      zones[Z.MID_D].val = 0.4 + progRun * 0.5;
      zones[Z.DEF_C].val = 0.5;
    } else {
      zones[Z.DEF_C].val = 0.9;
      zones[Z.DEF_G].val = 0.3;
      zones[Z.DEF_D].val = 0.3;
      zones[Z.MID_C].val = progPass * 0.4;
    }
  } else if (type === 'Midfielder') {
    if (pos.includes('dmf')) {
      zones[Z.MID_C].val = 0.85;
      zones[Z.DEF_C].val = 0.5 + inter * 0.3;
      zones[Z.MID_G].val = 0.3;
      zones[Z.MID_D].val = 0.3;
    } else if (pos.includes('lcmf') || pos.includes('lamf')) {
      zones[Z.MID_G].val = 0.75;
      zones[Z.MID_C].val = 0.55;
      zones[Z.ATT_G].val = progRun * 0.7;
    } else if (pos.includes('rcmf') || pos.includes('ramf')) {
      zones[Z.MID_D].val = 0.75;
      zones[Z.MID_C].val = 0.55;
      zones[Z.ATT_D].val = progRun * 0.7;
    } else {
      zones[Z.MID_C].val = 0.85;
      zones[Z.MID_G].val = 0.35;
      zones[Z.MID_D].val = 0.35;
      zones[Z.ATT_C].val = progPass * 0.5;
    }
  } else { // Attacker
    if (pos.includes('lw') || pos.includes('lwf') || pos.includes('lamf')) {
      zones[Z.ATT_G].val = 0.85;
      zones[Z.MID_G].val = 0.45;
      zones[Z.ATT_C].val = touches * 0.6;
    } else if (pos.includes('rw') || pos.includes('rwf') || pos.includes('ramf')) {
      zones[Z.ATT_D].val = 0.85;
      zones[Z.MID_D].val = 0.45;
      zones[Z.ATT_C].val = touches * 0.6;
    } else {
      zones[Z.ATT_C].val = 0.9;
      zones[Z.MID_C].val = 0.4;
      zones[Z.ATT_G].val = 0.25;
      zones[Z.ATT_D].val = 0.25;
    }
  }
  return zones;
}

function valToHeatColor(v) {
  if (v >= 0.75) return '#00e5a0';
  if (v >= 0.55) return '#3b82f6';
  if (v >= 0.35) return '#8b5cf6';
  if (v >= 0.15) return '#374151';
  return '#1a2234';
}

// ---- Polyvalence positions ----
function buildPolyvalence(player) {
  const rawPos = (player['Position'] || player._type).split(',').map(p => p.trim());
  // Give main position ~60%, rest split equally
  const total = rawPos.length;
  return rawPos.map((p, i) => ({
    pos: p,
    pct: i === 0 ? Math.round(60 + (40 / total)) : Math.round(40 / total)
  }));
}

// ---- Fit analysis ----
function computeFit(player, targetSystem) {
  const type = player._type;
  const progPass = getStat(player, 'Progressive passes per 90');
  const progRun  = getStat(player, 'Progressive runs per 90');
  const press    = getStat(player, 'pAdj Tkl+Int per 90');
  const xA       = getStat(player, 'xA per 90');
  const xG       = getStat(player, 'npxG per 90');
  const drib     = getStat(player, 'Successful dribbles, %');
  const defDuel  = getStat(player, 'Defensive duels won, %');
  const aerial   = getStat(player, 'Aerial duels won, %');
  const longPass = getStat(player, 'Accurate long passes, %');

  const FIT_RULES = {
    '4-3-3': {
      'GK':       { score: (longPass + getStat(player,'Exits per 90')) / 2 * 100, adj: ['Sweeper-keeper idéal pour la presse haute', 'Relance courte avec les CBs'] },
      'Defender': { score: (defDuel + progPass) / 2 * 100, adj: ['Latéraux doivent monter haut', 'CBs doivent relancer proprement'] },
      'Midfielder':{ score: (press + progPass + xA) / 3 * 100, adj: ['Milieu haut doit presser haut', 'Box-to-box pour couvrir les latéraux offensifs'] },
      'Attacker': { score: (drib + xG + progRun) / 3 * 100, adj: ['Ailiers doivent centrer ou partir en 1v1', 'CF doit fixer les CBs'] },
    },
    '4-2-3-1': {
      'GK':       { score: longPass * 100, adj: ['Longues balles vers les ailiers', 'Relance adaptée au double pivot'] },
      'Defender': { score: (defDuel * 0.7 + progPass * 0.3) * 100, adj: ['Latéraux plus défensifs qu\'en 4-3-3', 'Double pivot couvre le dos des latéraux'] },
      'Midfielder':{ score: (press + progPass) / 2 * 100, adj: ['Double pivot doit être complémentaire (récupérateur + relanceur)', 'Le n°10 doit crée et relier'] },
      'Attacker': { score: (xG + xA) / 2 * 100, adj: ['CF unique — axe et finition', 'Ailiers efficaces en transition'] },
    },
    '4-4-2': {
      'GK':       { score: getStat(player,'Save rate, %') * 100, adj: ['Jeu direct fréquent', 'GK actif sur les 2e balles'] },
      'Defender': { score: defDuel * 100, adj: ['CBs doivent gérer 2 attaquants adverses', 'Latéraux importants à la récupération'] },
      'Midfielder':{ score: (press + progRun) / 2 * 100, adj: ['Milieu doit couvrir beaucoup d\'espace', 'Chaque milieu= un récupérateur + un relanceur'] },
      'Attacker': { score: (xG + aerial) / 2 * 100, adj: ['Un CF mobile, un pivot — complémentarité clé', 'Présence dans la surface prioritaire'] },
    },
    '3-5-2': {
      'GK':       { score: (getStat(player,'Save rate, %') + longPass) / 2 * 100, adj: ['Ligne haute — GK sweeper recommandé'] },
      'Defender': { score: defDuel * 100, adj: ['CBs en zone — couverture latérale critique', 'Wingbacks offensifs = remplacent les latéraux'] },
      'Midfielder':{ score: (press + progPass + xA) / 3 * 100, adj: ['Milieu 3 — un récup + un box-to-box + un meneur', 'Wingbacks doivent compenser offensivement'] },
      'Attacker': { score: (xG + aerial) / 2 * 100, adj: ['2 attaquants doivent créer de la profondeur', 'Complémentarité pivot/mobile'] },
    },
    '3-4-3': {
      'GK':       { score: (getStat(player,'Exits per 90') + longPass) / 2 * 100, adj: ['Ligne haute agressive — sweeper-keeper idéal'] },
      'Defender': { score: (defDuel + aerial) / 2 * 100, adj: ['3 CBs doivent couvrir toute la largeur', 'CBs capables de relancer proprement'] },
      'Midfielder':{ score: (progPass + xA) / 2 * 100, adj: ['Double pivot — protection + relance', 'Midfielders surchargés défensivement'] },
      'Attacker': { score: (drib + xG + xA) / 3 * 100, adj: ['Trio offensif — mobilité, inter-change', 'CF mobile, ailiers qui rentrent dans l\'axe'] },
    },
    '5-3-2': {
      'GK':       { score: getStat(player,'Save rate, %') * 100, adj: ['Bloc bas — GK solide sur sa ligne', 'Peu de swei keeper'] },
      'Defender': { score: (defDuel + aerial) / 2 * 100, adj: ['5 défenseurs — profil physique premier', 'Wingbacks clé à la sortie de balle'] },
      'Midfielder':{ score: (press + defDuel) / 2 * 100, adj: ['Trio compact — presse haut mais retombe vite', 'Milieu doit tenir le bloc 5-3'] },
      'Attacker': { score: (xG * 0.6 + aerial * 0.4) * 100, adj: ['2 attaquants en contre — explosivité', 'Présence physique pour tenir les balles'] },
    },
    '4-1-4-1': {
      'GK':       { score: longPass * 100, adj: ['Long balls vers le n°10 ou ailiers', 'GK actif aux pieds'] },
      'Defender': { score: (defDuel * 0.6 + progPass * 0.4) * 100, adj: ['Pivot protège les 4 défenseurs', 'Latéraux soutenus par les milieux'] },
      'Midfielder':{ score: (press + progPass + xA) / 3 * 100, adj: ['Pivot doit tout récupérer', '4 milieux doivent presser et relancer vite'] },
      'Attacker': { score: (xG + xA) / 2 * 100, adj: ['CF seul — doit tenir les balles', 'Reprises de volée et pointe dans la surface'] },
    },
  };

  const sysRules = FIT_RULES[targetSystem] || FIT_RULES['4-3-3'];
  const typeRules = sysRules[type] || sysRules['Midfielder'];
  const raw = Math.min(100, Math.max(10, Math.round(typeRules.score)));
  return { score: raw, adjustments: typeRules.adj, color: raw >= 70 ? '#00e5a0' : raw >= 50 ? '#3b82f6' : '#f59e0b' };
}

// ---- Narrative builders ----
function buildSystemeNarrative(player, role, system) {
  const name = player['Player'].split(' ').pop();
  const club = player['Team'];
  return `<strong>${name}</strong> s'intègre de manière optimale dans une animation en <em>${system}</em> avec <strong>${club}</strong> cette saison. 
Son rôle précis sur le terrain équivaut à un profil de <em>${role.role}</em> — ${role.desc}. 
Dans cette configuration tactique, il doit assumer <strong>${getRoleResponsibility(player, role.role)}</strong>. 
L'analytics le présente comme ${getRoleInSystem(player._type, role.role)}.`;
}

function getRoleResponsibility(player, role) {
  const map = {
    'Régista': 'la distribution depuis le double pivot et la relance longue quand la presse adverse est haute',
    'Box-to-Box': 'le volume de course, le pressing et les arrivées en second rideau dans la surface',
    'Mezzala': 'les décrochages dans le demi-espace et les passes en profondeur vers le CF',
    'Sentinelle': 'la récupération de balle et la protection de la défense',
    'Meneur Classique': 'le tempo du jeu et la création de chances depuis l\'axe médian',
    'Milieu Central': 'l\'équilibre entre les phases offensives et défensives',
    'Ball-Playing CB': 'la relance propre depuis le dos et la sortie de balle sous pression',
    'Défenseur Aérien': 'la défense de la surface sur les centres et corners',
    'Défenseur Central': 'la solidité défensive et la gestion de l\'axe',
    'Latéral Offensif': 'les montées sur les côtés et les centres depuis la profondeur',
    'Latéral Défensif': 'la rigueur défensive et le bon placement dans le couloir',
    'Latéral': 'l\'équilibre défense-attaque sur son couloir',
    'Sweeper-Keeper': 'la sortie de balle aux pieds et l\'intervention hors de la surface',
    'Shot-Stopper': 'les arrêts clés et la solidité sur les frappes cadrées',
    'Gardien Classique': 'la sécurité sur la ligne et les dégagements',
    'Buteur Pur': 'la finition dans la surface et les appels dans le dos de la défense',
    'Ailier Percutant': 'les situatitons de 1v1 sur le couloir et les centres/tirs',
    'Avant-Centre Pivot': 'la réception dos au but et les remises pour les milieux qui arrivent',
    'Faux 9 / Ombre': 'les décrochages pour relier milieu et attaque et libérer les espaces',
    'Attaquant de Profondeur': 'l\'exploitation de la profondeur derrière la défense adverse',
    'Attaquant': 'la création et la finition dans la zone offensive',
  };
  return map[role] || 'son rôle dans l\'organisation collective';
}

function getRoleInSystem(type, role) {
  const map = {
    'Box-to-Box': 'le moteur de l\'équipe — avec un abattage kilométrique important',
    'Mezzala': 'une lame dans le demi-espace droit ou gauche',
    'Régista': 'le chef d\'orchestre du milieu',
    'Sentinelle': 'le bouclier devant la défense',
    'Ball-Playing CB': 'le défenseur qui lance les phases offensives',
    'Latéral Offensif': 'le wingback qui charge la ligne adverse',
    'Sweeper-Keeper': 'le 11e joueur de champ',
    'Buteur Pur': 'le finisseur — essentiel pour concrétiser dans la surface',
    'Ailier Percutant': 'le danger tactique numéro 1 en 1v1 sur son couloir',
    'Avant-Centre Pivot': 'le point d\'appui du jeu direct',
    'Faux 9 / Ombre': 'le joueur qui crée les espaces pour ses coéquipiers',
  };
  return map[role] || `le chaînon clé sur son secteur (${type})`;
}

function buildHeatmapNarrative(player, zones) {
  const name = player['Player'].split(' ').pop();
  const hot = zones.map((z, i) => ({ ...z, i })).filter(z => z.val >= 0.6).sort((a, b) => b.val - a.val);
  const cold = zones.map((z, i) => ({ ...z, i })).filter(z => z.val < 0.2);

  const zoneNames = [
    'tiers défensif Gauche', 'tiers défensif Centre', 'tiers défensif Droit',
    'couloir médian Gauche', 'axe central', 'couloir médian Droit',
    'tiers offensif Gauche', 'tiers offensif Centre (surface)', 'tiers offensif Droit',
  ];

  const hotZoneStr = hot.map(z => `<em>${zoneNames[z.i]}</em>`).join(' et ') || '<em>aucune zone dominante claire</em>';
  const coldZoneStr = cold.length > 0 ? cold.map(z => zoneNames[z.i]).join(', ') : 'pas de zones systématiquement évitées';

  return `
<p class="rapport-text">
  Selon ses métriques de déplacement et son poste, <strong>${name}</strong> est principalement présent dans : ${hotZoneStr}.<br/><br/>
  Zone la plus dense d'activité : <em>${hot[0] ? zoneNames[hot[0].i] : 'axe central'}</em> — c'est là qu'il touche la balle le plus souvent, qu'il perd ou gagne des duels, et qu'il initie ses actions.<br/><br/>
  Zones relativement peu fréquentées : <strong>${coldZoneStr}</strong>. 
  Ça ne veut pas dire qu'il est absent — mais son impact y est limité par son positionnement tactique.
</p>`;
}

function buildPhasesContent(player) {
  const type = player._type;
  const progPass = getStat(player, 'Progressive passes per 90');
  const progRun  = getStat(player, 'Progressive runs per 90');
  const press    = getStat(player, 'pAdj Tkl+Int per 90');
  const xA       = getStat(player, 'xA per 90');
  const passes   = getStat(player, 'Passes per 90');
  const inter    = getStat(player, 'PAdj Interceptions');
  const defDuel  = getStat(player, 'Defensive duels won, %');
  const smart    = getStat(player, 'Smart passes per 90');
  const xG       = getStat(player, 'npxG per 90');
  const runs     = getStat(player, 'Progressive runs per 90');

  const phases = {
    'GK': {
      poss:  `En possession, il agit comme <em>point de départ de la relance</em>. ${longPassDesc(getStat(player,'Accurate long passes, %'))} ${exitDesc(getStat(player,'Exits per 90'))}`,
      hors:  `Hors possession, se concentre sur sa ligne — mais ${getStat(player,'Exits per 90') > 0.6 ? 'il <em>sort sur les centres et les longues balles</em> de manière active' : 'il reste prudent et préfère la sécurité axiale'}. Interventions hors surface : ${Math.round(getStat(player,'Exits per 90')*100)}e percentile.`,
      trans: `Sur transition défense→attaque : ${getStat(player,'Accurate long passes, %') > 0.6 ? 'relance longue précise pour lancer le contre rapidement' : 'privilégie la relance courte — sécurise avant tout'}. Hors possession adverse : repositionnement rapide.`
    },
    'Defender': {
      poss:  `En possession, ${progPass > 0.65 ? 'distribue des <em>passes progressives</em> pour casser les deuxièmes rideaux — relanceur direct' : passes > 0.55 ? 'utilise des circuits courts horizontaux — sécurise le ballon' : 'privilégie le jeu direct — limite la prise de risque défensive'}. Passes astucieuses (Smart passes) : ${Math.round(smart*100)}e percentile.`,
      hors:  `Sans ballon, ${defDuel > 0.65 ? 'véritable dueliste physique — <em>imperméable en un-contre-un</em>' : defDuel > 0.45 ? 'compétitif dans les duels, structuré dans le bloc' : 'préfère le placement intelligent et l\'interception à l\'engagement physique brut'}. Intensité au pressing : ${Math.round(press*100)}e percentile.`,
      trans: `Sur perte de balle : ${inter > 0.55 ? '<em>récupération rapide</em> — interception avant que la prise de risque soit trop grande' : 'retour immédiat dans le bloc, pas de folie'}. Sur récup : ${progPass > 0.6 ? 'relance vite et progresse' : 'sécurise d\'abord'}.`
    },
    'Midfielder': {
      poss:  `En possession, ${passes > 0.65 ? 'très haut volume de passes — <em>orchestre le jeu positionnel</em>' : progPass > 0.65 ? 'spécialiste des <em>passes progressives</em> — casse les lignes' : 'jeu simple, préfère la conservation'}. Avec ballon, il ${smart > 0.6 ? 'cherche la passe risquée mais astucieuse — vision rare' : 'joue propre et fiable — pas de prise de risque inutile'}. xA : ${Math.round(xA*100)}%ile.`,
      hors:  `Sans ballon, ${press > 0.65 ? '<em>presseur acharné</em> — monte vite sur le porteur, coupe les lignes de passe' : press > 0.45 ? 'pressing modéré — s\'organise dans le bloc' : 'préfère le bloc-médian, évite les courses stériles'}. Duels : ${Math.round(getStat(player,'Duels won, %')*100)}%ile.`,
      trans: `Sur perte de balle : ${press > 0.6 ? '<em>réaction immédiate</em> — pressing réflexe sur le porteur' : 'retrait organisé, retour dans le bloc'}. Sur récupération : ${progRun > 0.6 ? '<em>course progressive</em> avec balle — accélère le jeu de transition' : progPass > 0.6 ? 'passe en profondeur rapide vers l\'avant' : 'conservation et organisation'}.`
    },
    'Attacker': {
      poss:  `En possession, ${xA > 0.65 ? '<em>créateur de chances</em> — cherche la passe décisive autant que le tir' : xG > 0.65 ? '<em>finisseur</em> — se positionne pour frapper, pas pour combiner' : 'dualiste entre création et finition'}. Touche balle dans la surface : ${Math.round(getStat(player,'Touches in box per 90')*100)}%ile. Dribbles : ${Math.round(getStat(player,'Successful dribbles, %')*100)}%ile.`,
      hors:  `Sans ballon, ${press > 0.55 ? 'premier défenseur de l\'équipe — <em>pressing haut</em> pour piéger les CBs adverses' : 'pressing modéré — garder l\'énergie pour les actions offensives'}. Se place pour les contre-attaques en transition.`,
      trans: `Sur récupération : ${runs > 0.65 ? '<em>décrochage immédiat en profondeur</em> — exploite la défense déstructurée' : xA > 0.55 ? 'cherche le combinaison rapide pour créer la surnombre' : 'appel dans le dos et finition'}. Sur perte : applique léger pressing puis recule dans le bloc.`
    }
  };
  return phases[type] || phases['Midfielder'];
}

function longPassDesc(v) {
  if (v > 0.7) return 'Long pass précis — peut switcher de couloir ou lancer en profondeur.';
  if (v > 0.5) return 'Long pass acceptable — utilise quand nécessaire.';
  return 'Préfère jouer court — long pass pas son point fort.';
}
function exitDesc(v) {
  if (v > 0.65) return 'Sort souvent de sa surface pour couper les centres et appuyer la défense haute.';
  if (v > 0.4) return 'Sortit parfois dans le demi-espace.';
  return 'Reste sur sa ligne — peu d\'interventions hors surface.';
}

// ---- Key stats chips ----
function buildKeyStatsForRapport(player) {
  const type = player._type;
  const allStats = {
    'GK': [
      { key: 'Save rate, %', label: 'Save Rate', icon: 'ph-hand-palm' },
      { key: 'Exits per 90', label: 'Sorties / 90', icon: 'ph-person-simple-run' },
      { key: 'Accurate long passes, %', label: 'Long Pass %', icon: 'ph-target' },
      { key: 'Prevented goals per 90', label: 'Buts Prévenus', icon: 'ph-shield-check' },
    ],
    'Defender': [
      { key: 'Defensive duels won, %', label: 'Duels Déf.', icon: 'ph-swords' },
      { key: 'PAdj Interceptions', label: 'Interceptions', icon: 'ph-hand-pointing' },
      { key: 'Aerial duels won, %', label: 'Aérien', icon: 'ph-arrow-up' },
      { key: 'Progressive passes per 90', label: 'Prog Pass', icon: 'ph-arrow-right' },
    ],
    'Midfielder': [
      { key: 'Progressive passes per 90', label: 'Prog Pass', icon: 'ph-arrow-right' },
      { key: 'xA per 90', label: 'xA / 90', icon: 'ph-gift' },
      { key: 'pAdj Tkl+Int per 90', label: 'Tkl+Int', icon: 'ph-fire' },
      { key: 'Duels won, %', label: 'Duels Gagnés', icon: 'ph-swords' },
      { key: 'Smart passes per 90', label: 'Smart Pass', icon: 'ph-brain' },
    ],
    'Attacker': [
      { key: 'npxG per 90', label: 'npxG / 90', icon: 'ph-lightning' },
      { key: 'xA per 90', label: 'xA / 90', icon: 'ph-gift' },
      { key: 'Successful dribbles, %', label: 'Dribbles', icon: 'ph-game-controller' },
      { key: 'Touches in box per 90', label: 'Surface', icon: 'ph-package' },
      { key: 'Shot assists per 90', label: 'Shot Assists', icon: 'ph-target' },
    ],
  };
  return allStats[type] || allStats['Midfielder'];
}

// ---- Main render ----
function generateRapport() {
  if (!rapportPlayer) return;
  const player = rapportPlayer;
  const targetSystem = document.getElementById('fit-system-select').value;
  const type = player._type;
  const colors = POS_COLORS[type] || POS_COLORS['Midfielder'];
  const score = computeScore(player);
  const scoreColor = score >= 70 ? '#00e5a0' : score >= 45 ? '#3b82f6' : '#f59e0b';
  const flag = getFlag(player['Birth country']);
  const name = player['Player'] || '—';
  const club = player['Team'] || '—';
  const age = player['Age'] && player['Age'] !== '0' ? player['Age'] + ' ans' : 'N/A';
  const pos = player['Position'] || type;
  const role = inferRole(player);
  const system = inferSystem(player);
  const heatZones = buildHeatmapZones(player);
  const phases = buildPhasesContent(player);
  const polyvalence = buildPolyvalence(player);
  const fit = computeFit(player, targetSystem);
  const keyStats = buildKeyStatsForRapport(player);

  // Heatmap grid HTML
  const zoneLabels = [
    ['G','C','D'],['G','C','D'],['G','C','D'],
  ];
  const rowLabels = ['⬇️ DEF','⚙️ MID','⬆️ ATT'];
  let heatmapHtml = `<div style="display:grid;grid-template-columns:40px repeat(3,1fr);gap:4px;max-width:380px;margin:16px 0">`;
  heatmapHtml += `<div></div><div style="text-align:center;font-size:11px;color:var(--text-muted)">Gauche</div><div style="text-align:center;font-size:11px;color:var(--text-muted)">Centre</div><div style="text-align:center;font-size:11px;color:var(--text-muted)">Droit</div>`;
  for (let row = 0; row < 3; row++) {
    heatmapHtml += `<div style="display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--text-muted)">${rowLabels[row]}</div>`;
    for (let col = 0; col < 3; col++) {
      const z = heatZones[row * 3 + col];
      const bg = valToHeatColor(z.val);
      const alpha = Math.round(z.val * 90 + 10);
      heatmapHtml += `
        <div style="background:${bg};opacity:${z.val < 0.15 ? 0.3 : 1};border-radius:8px;padding:14px 4px;text-align:center;transition:all 0.3s">
          <div style="font-size:11px;font-weight:700;color:rgba(255,255,255,${z.val > 0.4 ? 1 : 0.4})">${Math.round(z.val * 100)}%</div>
        </div>`;
    }
  }
  heatmapHtml += `</div>`;

  // Key stats chips
  const statsChipsHtml = `<div class="rapport-stats-grid">` +
    keyStats.map(s => {
      const val = getStat(player, s.key);
      const pct = Math.round(val * 100);
      const bc = pct >= 70 ? '#00e5a0' : pct >= 45 ? '#3b82f6' : '#f59e0b';
      return `
      <div class="rapport-stat-chip">
        <div style="font-size:20px;margin-bottom:6px"><i class="ph-bold ${s.icon}"></i></div>
        <div class="rapport-stat-chip-val" style="color:${bc}">${pct}%</div>
        <div class="rapport-stat-chip-label">${s.label}</div>
        <div class="rapport-stat-chip-bar"><div class="rapport-stat-chip-fill" style="width:${pct}%;background:${bc}"></div></div>
      </div>`;
    }).join('') + `</div>`;

  // Phase blocks
  const phaseHtml = `
  <div class="phase-grid">
    <div class="phase-block" style="border-color:rgba(0,229,160,0.3)">
      <div class="phase-block-icon" style="color:#00e5a0"><i class="ph-fill ph-circle"></i></div>
      <div class="phase-block-title" style="color:#00e5a0">En possession</div>
      <div class="phase-block-text">${phases.poss}</div>
    </div>
    <div class="phase-block" style="border-color:rgba(239,68,68,0.3)">
      <div class="phase-block-icon" style="color:#ef4444"><i class="ph-fill ph-circle"></i></div>
      <div class="phase-block-title" style="color:#ef4444">Hors possession</div>
      <div class="phase-block-text">${phases.hors}</div>
    </div>
    <div class="phase-block" style="border-color:rgba(251,146,60,0.3)">
      <div class="phase-block-icon" style="color:#fb923c"><i class="ph-fill ph-circle"></i></div>
      <div class="phase-block-title" style="color:#fb923c">Transitions</div>
      <div class="phase-block-text">${phases.trans}</div>
    </div>
  </div>`;

  // Polyvalence
  const polyHtml = `<div class="polyvalence-list">` +
    polyvalence.map(p => {
      const bc = p.pct >= 50 ? colors.accent : 'var(--text-muted)';
      return `
      <div class="polyvalence-row">
        <div class="polyvalence-pos">${p.pos}</div>
        <div class="polyvalence-bar-bg"><div class="polyvalence-bar-fill" style="width:${p.pct}%;background:${colors.accent.includes('var') ? '#a78bfa' : colors.accent}"></div></div>
        <div class="polyvalence-pct" style="color:${colors.accent.includes('var') ? '#a78bfa' : colors.accent}">${p.pct}%</div>
      </div>`;
    }).join('') + `</div>
    <p class="rapport-text" style="margin-top:12px">
      Poste principal : <em>${polyvalence[0]?.pos}</em>. ${polyvalence.length > 1 
        ? `Peut aussi dépanner sur <strong>${polyvalence.slice(1).map(p=>p.pos).join(', ')}</strong> selon les besoins tactiques.`
        : 'Profil assez monovalent — difficile de le repositionner sans perte de rendement.'}
    </p>`;

  // Fit section
  const fitHtml = `
  <div class="fit-grid">
    <div class="fit-block" style="border-color:${fit.color}40">
      <div style="font-family:var(--font-display);font-size:15px;font-weight:700;margin-bottom:4px">Compatibilité <em style="color:${fit.color}">${targetSystem}</em></div>
      <div class="fit-score-bar">
        <div class="fit-score-track"><div class="fit-score-fill" style="width:${fit.score}%;background:${fit.color}"></div></div>
        <span style="font-family:var(--font-display);font-size:22px;font-weight:800;color:${fit.color}">${fit.score}<small style="font-size:13px">/100</small></span>
      </div>
      <p class="rapport-text" style="margin-top:10px">
        ${fit.score >= 70 ? `<em>Fit excellent</em> — ${name.split(' ').pop()} serait très à l'aise dans ce système.` 
          : fit.score >= 50 ? `<em>Fit modéré</em> — compatible mais nécessite des ajustements tactiques.` 
          : `<em>Fit difficile</em> — ce système demande des qualités que le joueur n'a pas en dominante.`}
      </p>
    </div>
    <div class="fit-block" style="border-color:rgba(255,255,255,0.1)">
      <div style="font-family:var(--font-display);font-size:14px;font-weight:700;margin-bottom:12px;color:var(--text-muted)"><i class="ph ph-gear"></i> Ajustements nécessaires</div>
      <div class="fit-adjustments">
        ${fit.adjustments.map(a => `<div class="fit-adj-item">→ ${a}</div>`).join('')}
      </div>
    </div>
  </div>`;

  // Assemble the full rapport
  document.getElementById('rapport-output').innerHTML = `
  <div class="rapport-card">
    <!-- HEADER -->
    <div class="rapport-card-header">
      <div class="rapport-player-avatar" style="background:${colors.bg}">${getInitials(name)}</div>
      <div style="flex:1">
        <div class="rapport-player-name">${flag} ${name}</div>
        <div class="rapport-player-meta">
          <span class="rapport-meta-tag"><i class="ph ph-stadium"></i> ${club}</span>
          <span class="rapport-meta-tag"><i class="ph ph-calendar"></i> ${age}</span>
          <span class="rapport-meta-tag"><i class="ph ph-globe-hemisphere-west"></i> ${player['Birth country'] || '—'}</span>
          <span class="rapport-meta-tag"><i class="ph ph-trophy"></i> Botola Pro 25-26</span>
        </div>
        <div class="rapport-role-badge pos-${type}">${role.role}</div>
      </div>
      <div class="rapport-score-area">
        <div class="rapport-score-big" style="color:${scoreColor}">${score}</div>
        <div class="rapport-score-small">SCORE GLOBAL</div>
        <div style="font-size:11px;color:var(--text-muted);margin-top:4px">${type.toUpperCase()}</div>
      </div>
    </div>

    <div class="rapport-sections">

      <!-- 1. SYSTÈME -->
      <div class="rapport-section">
        <div class="rapport-section-header">
          <div class="rapport-section-num">1</div>
          <div class="rapport-section-title"><i class="ph ph-soccer-ball"></i> Système de jeu & Rôle</div>
          <div class="rapport-section-subtitle">${system}</div>
        </div>
        <p class="rapport-text">${buildSystemeNarrative(player, role, system)}</p>
        ${statsChipsHtml}
      </div>

      <!-- 2. HEATMAP -->
      <div class="rapport-section">
        <div class="rapport-section-header">
          <div class="rapport-section-num">2</div>
          <div class="rapport-section-title"><i class="ph ph-map-trifold"></i> Heatmap Narrative</div>
          <div class="rapport-section-subtitle">Zones d'influence</div>
        </div>
        ${heatmapHtml}
        ${buildHeatmapNarrative(player, heatZones)}
      </div>

      <!-- 3. PHASES -->
      <div class="rapport-section">
        <div class="rapport-section-header">
          <div class="rapport-section-num">3</div>
          <div class="rapport-section-title"><i class="ph ph-arrows-counter-clockwise"></i> Phases de positionnement</div>
          <div class="rapport-section-subtitle">Possession · Hors possession · Transitions</div>
        </div>
        ${phaseHtml}
      </div>

      <!-- 4. POLYVALENCE -->
      <div class="rapport-section">
        <div class="rapport-section-header">
          <div class="rapport-section-num">4</div>
          <div class="rapport-section-title"><i class="ph ph-git-branch"></i> Polyvalence</div>
          <div class="rapport-section-subtitle">${polyvalence.length} poste(s) référencé(s)</div>
        </div>
        ${polyHtml}
      </div>

      <!-- 5. FIT TACTIQUE -->
      <div class="rapport-section">
        <div class="rapport-section-header">
          <div class="rapport-section-num">5</div>
          <div class="rapport-section-title"><i class="ph ph-check-circle"></i> Fit Tactique</div>
          <div class="rapport-section-subtitle">Système cible : ${targetSystem}</div>
        </div>
        ${fitHtml}
      </div>

    </div>
  </div>

  <div class="rapport-actions">
    <button class="btn-primary" onclick="showRadarFor(${player._id})"><i class="ph ph-broadcast"></i> Voir radar</button>
    <button class="btn-secondary" onclick="startCompareWith(${player._id})"><i class="ph ph-scales"></i> Comparer</button>
    <button class="btn-secondary" onclick="showPlayerDetail(${player._id})"><i class="ph ph-chart-bar"></i> Fiche complète</button>
    <button class="btn-secondary" onclick="window.print()"><i class="ph ph-printer"></i> Imprimer</button>
  </div>`;
}

