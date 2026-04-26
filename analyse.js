
// ============================================================
// ===== ANALYSE STATS ENGINE =====
// ============================================================

let analysePlayer = null;

if (!window.AXES_DEF) window.AXES_DEF = {
  'GK': {
    'Défense':     ['Save rate, %', 'Prevented goals per 90', 'Shots against per 90', 'Goals prevented %'],
    'Progression': ['Exits per 90', 'Accurate long passes, %', 'Passes per 90', 'Accurate passes, %'],
    'Création':    ['Smart passes per 90', 'xA per 90', 'Aerial duels won, %', 'Progressive passes per 90'],
    'Finition':    ['Save rate, %', 'Prevented goals per 90', 'Exits per 90', 'Accurate long passes, %'],
  },
  'Defender': {
    'Défense':     ['Defensive duels won, %', 'PAdj Interceptions', 'PAdj Sliding tackles', 'Successful defensive actions per 90'],
    'Progression': ['Progressive passes per 90', 'Progressive runs per 90', 'Passes per 90', 'Accurate long passes, %'],
    'Création':    ['xA per 90', 'Shot assists per 90', 'Smart passes per 90', 'Accurate crosses, %'],
    'Finition':    ['Aerial duels won, %', 'Duels won, %', 'Non-penalty goals per 90', 'Fouls per 90'],
  },
  'Midfielder': {
    'Défense':     ['pAdj Tkl+Int per 90', 'PAdj Interceptions', 'Defensive duels won, %', 'Successful defensive actions per 90'],
    'Progression': ['Progressive passes per 90', 'Progressive runs per 90', 'Passes per 90', 'Accelerations per 90'],
    'Création':    ['xA per 90', 'Smart passes per 90', 'Shot assists per 90', 'Accurate crosses, %'],
    'Finition':    ['npxG per 90', 'Non-penalty goals per 90', 'Touches in box per 90', 'Shots per 90'],
  },
  'Attacker': {
    'Défense':     ['Fouls suffered per 90', 'Duels won, %', 'pAdj Tkl+Int per 90', 'Defensive duels won, %'],
    'Progression': ['Progressive runs per 90', 'Accelerations per 90', 'Progressive passes per 90', 'Successful dribbles, %'],
    'Création':    ['xA per 90', 'Shot assists per 90', 'Smart passes per 90', 'Accurate crosses, %'],
    'Finition':    ['npxG per 90', 'Non-penalty goals per 90', 'Touches in box per 90', 'Goal conversion, %'],
  },
};
const AXES_DEF = window.AXES_DEF;

if (!window.AXES_COLORS) window.AXES_COLORS = {
  'Défense':     { color: '#ef4444', emoji: '<i class="ph-bold ph-shield-check"></i>' },
  'Progression': { color: '#3b82f6', emoji: '<i class="ph-bold ph-trend-up"></i>' },
  'Création':    { color: '#8b5cf6', emoji: '<i class="ph-bold ph-magic-wand"></i>' },
  'Finition':    { color: '#f59e0b', emoji: '<i class="ph-bold ph-target"></i>' },
};
const AXES_COLORS = window.AXES_COLORS;

const ALL_PCT_METRICS = {
  'GK': [
    { key: 'Save rate, %',            label: "Taux d'arrêt" },
    { key: 'Prevented goals per 90',  label: 'Buts prévenus / 90' },
    { key: 'Conceded goals per 90',   label: 'Buts concédés / 90' },
    { key: 'Exits per 90',            label: 'Sorties / 90' },
    { key: 'Accurate long passes, %', label: 'Long Pass %' },
    { key: 'Passes per 90',           label: 'Passes / 90' },
    { key: 'Aerial duels won, %',     label: 'Duels aériens %' },
    { key: 'Goals prevented %',       label: 'Goals Prevented %' },
  ],
  'Defender': [
    { key: 'Defensive duels won, %',               label: 'Duels déf. %' },
    { key: 'PAdj Interceptions',                   label: 'Interceptions adj.' },
    { key: 'PAdj Sliding tackles',                 label: 'Tacles glissés adj.' },
    { key: 'Aerial duels won, %',                  label: 'Duels aériens %' },
    { key: 'Successful defensive actions per 90',  label: 'Actions déf. / 90' },
    { key: 'Progressive passes per 90',            label: 'Passes prog. / 90' },
    { key: 'Progressive runs per 90',              label: 'Courses prog. / 90' },
    { key: 'Accurate long passes, %',              label: 'Long Pass %' },
    { key: 'xA per 90',                            label: 'xA / 90' },
    { key: 'Duels won, %',                         label: 'Duels gagnés %' },
  ],
  'Midfielder': [
    { key: 'Progressive passes per 90',            label: 'Passes prog. / 90' },
    { key: 'Progressive runs per 90',              label: 'Courses prog. / 90' },
    { key: 'xA per 90',                            label: 'xA / 90' },
    { key: 'pAdj Tkl+Int per 90',                  label: 'Tkl+Int adj. / 90' },
    { key: 'PAdj Interceptions',                   label: 'Interceptions adj.' },
    { key: 'Passes per 90',                        label: 'Passes / 90' },
    { key: 'Duels won, %',                         label: 'Duels gagnés %' },
    { key: 'Defensive duels won, %',               label: 'Duels déf. %' },
    { key: 'Smart passes per 90',                  label: 'Smart Passes / 90' },
    { key: 'npxG per 90',                          label: 'npxG / 90' },
  ],
  'Attacker': [
    { key: 'npxG per 90',                          label: 'npxG / 90' },
    { key: 'Non-penalty goals per 90',             label: 'Buts (hors pen.) / 90' },
    { key: 'xA per 90',                            label: 'xA / 90' },
    { key: 'Successful dribbles, %',               label: 'Dribbles réussis %' },
    { key: 'Touches in box per 90',                label: 'Touches surface / 90' },
    { key: 'Shot assists per 90',                  label: 'Shot Assists / 90' },
    { key: 'Progressive runs per 90',              label: 'Courses prog. / 90' },
    { key: 'Goal conversion, %',                   label: 'Conversion %' },
    { key: 'Aerial duels won, %',                  label: 'Duels aériens %' },
    { key: 'npxG per shot',                        label: 'xG par tir' },
  ],
};

// Search wiring
const analyseSearchEl   = document.getElementById('analyse-search');
const analyseDropdownEl = document.getElementById('analyse-dropdown');
const analyseBtn        = document.getElementById('generate-analyse-btn');

analyseSearchEl.addEventListener('input', () => {
  const q = analyseSearchEl.value.toLowerCase().trim();
  if (!q) { analyseDropdownEl.classList.remove('open'); return; }
  const matches = ALL_PLAYERS.filter(p =>
    (p['Player'] || '').toLowerCase().includes(q) ||
    (p['Team']   || '').toLowerCase().includes(q)
  ).sort((a, b) => {
    // Sort by season (newest first) then by name
    const sA = a['League'].split(' ').pop();
    const sB = b['League'].split(' ').pop();
    if (sB !== sA) return sB.localeCompare(sA);
    return (a['Player'] || '').localeCompare(b['Player'] || '');
  }).slice(0, 10);
  analyseDropdownEl.innerHTML = matches.map(p => `
    <div class="dropdown-item" onclick="selectAnalysePlayer(${p._id})">
      <div class="dropdown-item-name">${p['Player']} ${getFlag(p['Birth country'])}</div>
      <div class="dropdown-item-sub">
        <i class="ph ph-shield"></i> ${p['Team']} · <i class="ph ph-calendar"></i> ${p['League']} · ${p['Position'] ? p['Position'].split(',')[0] : p._type}
      </div>
    </div>`).join('');
  analyseDropdownEl.classList.toggle('open', matches.length > 0);
});

document.addEventListener('click', (e) => {
  if (!analyseSearchEl.contains(e.target) && !analyseDropdownEl.contains(e.target))
    analyseDropdownEl.classList.remove('open');
});

function selectAnalysePlayer(id) {
  analysePlayer = ALL_PLAYERS.find(p => p._id === id);
  analyseDropdownEl.classList.remove('open');
  analyseSearchEl.value = analysePlayer ? analysePlayer['Player'] : '';
  analyseBtn.disabled = !analysePlayer;
}

function pctMedal(pct) {
  if (pct >= 90) return '<i class="ph-fill ph-medal" style="color:#ffd700"></i>';
  if (pct >= 75) return '<i class="ph-fill ph-medal" style="color:#c0c0c0"></i>';
  if (pct >= 60) return '<i class="ph-fill ph-star" style="color:#cd7f32"></i>';
  if (pct <= 20) return '<i class="ph-fill ph-warning-circle" style="color:#ef4444"></i>';
  return '';
}

function computeAxisScore(player, keys) {
  if (!keys || !keys.length) return 0;
  return Math.round(keys.reduce((s, k) => s + getStat(player, k), 0) / keys.length * 100);
}


const SCATTER_PRESETS = {
  'GK': [
    { id: 'shot-stopping', label: 'Shot Stopping (Taux d\'arrêt vs Buts prévenus)', x: 'Save rate, %', y: 'Prevented goals per 90' },
    { id: 'proactivity',   label: 'Proactivité (Sorties vs Long Pass %)', x: 'Exits per 90', y: 'Accurate long passes, %' }
  ],
  'Defender': [
    { id: 'pure-defense',  label: 'Pure Défense (Duels Déf. vs Interceptions)', x: 'Defensive duels won, %', y: 'PAdj Interceptions' },
    { id: 'technical-cb', label: 'Relance (Passes Prog. vs Duels Aériens)', x: 'Progressive passes per 90', y: 'Aerial duels won, %' },
    { id: 'fb-impact',     label: 'Impact Latéraux (Courses Prog. vs xA)', x: 'Progressive runs per 90', y: 'xA per 90' }
  ],
  'Midfielder': [
    { id: 'prog-def',      label: 'Progression vs Défense (Passes Prog. vs Tkl+Int)', x: 'Progressive passes per 90', y: 'pAdj Tkl+Int per 90' },
    { id: 'creative-mid',  label: 'Impact Créatif (xA vs Courses Prog.)', x: 'xA per 90', y: 'Progressive runs per 90' },
    { id: 'volume',        label: 'Volume de jeu (Passes/90 vs Précision %)', x: 'Passes per 90', y: 'Accurate passes, %' }
  ],
  'Attacker': [
    { id: 'finisher-creator', label: 'Finisseur vs Créateur (npxG vs xA)', x: 'npxG per 90', y: 'xA per 90' },
    { id: 'dribbler',      label: 'Dribbleur (Dribbles % vs Courses Prog.)', x: 'Successful dribbles, %', y: 'Progressive runs per 90' },
    { id: 'box-impact',    label: 'Présence Surface (Touches Box vs Conversion)', x: 'Touches in box per 90', y: 'Goal conversion, %' }
  ]
};

let currentScatterId = null;

function getTop20ForScatter(player, preset) {
  const type = player._type;
  const peers = ALL_PLAYERS.filter(p => p._type === type && p['League'] === player['League']);
  
  // Sort by Seasonal Percentile of X metric to get the true seasonal leaders
  const sorted = [...peers].sort((a, b) => getSeasonalStat(b, preset.x) - getSeasonalStat(a, preset.x));
  
  const top20 = sorted.slice(0, 20);
  if (!top20.find(p => p._id === player._id)) top20[19] = player;
  
  return top20.map(p => ({
    player: p,
    x: getSeasonalStat(p, preset.x), // Using seasonal relative percentiles for plot coords
    y: getSeasonalStat(p, preset.y),
    isTarget: p._id === player._id,
  }));
}

function generateAnalyse() {
  if (!analysePlayer) return;
  const player = analysePlayer;
  const type   = player._type;
  const colors = POS_COLORS[type] || POS_COLORS['Midfielder'];
  const flag   = getFlag(player['Birth country']);
  const name   = player['Player'] || '---';
  const club   = player['Team']   || '---';
  const age    = (player['Age'] && player['Age'] !== '0') ? player['Age'] + ' ans' : 'N/A';
  const pos    = player['Position'] ? player['Position'].split(',')[0] : type;
  
  const peers  = ALL_PLAYERS.filter(p => p._type === type && p['League'] === player['League']);

  // Default scatter
  const presets = SCATTER_PRESETS[type] || SCATTER_PRESETS['Midfielder'];
  if (!currentScatterId) currentScatterId = presets[0].id;

  // 1. Percentiles (RE-CALCULATED SEASONALLY)
  const metrics = ALL_PCT_METRICS[type] || ALL_PCT_METRICS['Midfielder'];
  const pctRowsHtml = metrics.map(m => {
    const sPct = getSeasonalStat(player, m.key);
    const pct = Math.round(sPct * 100);
    const bc  = pct >= 70 ? '#00e5a0' : pct >= 45 ? '#3b82f6' : '#f59e0b';
    return `<div class="pct-row">
      <div class="pct-label" title="${m.key}">${m.label}</div>
      <div class="pct-track"><div class="pct-fill" style="width:${pct}%;background:${bc}"></div></div>
      <div class="pct-val" style="color:${bc}">${pct}<small style="font-size:9px">e</small></div>
      <div class="pct-medal">${pctMedal(pct)}</div>
    </div>`;
  }).join('');

  // 2. Radar axes (RE-CALCULATED SEASONALLY)
  const axDef = AXES_DEF[type] || AXES_DEF['Midfielder'];
  const axList = Object.keys(axDef);
  const axScores = {};
  axList.forEach(ax => { 
     const keys = axDef[ax];
     const avg = keys.reduce((s, k) => s + getSeasonalStat(player, k), 0) / keys.length;
     axScores[ax] = Math.round(avg * 100);
  });
  const globalScore = Math.round(axList.reduce((s, ax) => s + axScores[ax], 0) / axList.length);
  const gColor = globalScore >= 70 ? '#00e5a0' : globalScore >= 45 ? '#3b82f6' : '#f59e0b';

  const axesHtml = axList.map(ax => {
    const sc = axScores[ax];
    const ac = AXES_COLORS[ax];
    const keysHtml = axDef[ax].slice(0, 3).map(k => {
      const v = Math.round(getSeasonalStat(player, k) * 100);
      return `<div class="axis-key-item"><span>${k.replace(' per 90','').replace(', %','%')}</span><span class="axis-key-val" style="color:${ac.color}">${v}%</span></div>`;
    }).join('');
    return `<div class="axis-card">
      <div class="axis-header">
        <div><div style="font-size:20px;margin-bottom:4px">${ac.emoji}</div><div class="axis-name" style="color:${ac.color}">${ax}</div></div>
        <div style="text-align:right"><div class="axis-score" style="color:${ac.color}">${sc}</div><div class="axis-score-sub">/100</div></div>
      </div>
      <div class="axis-bar-bg"><div class="axis-bar-fill" style="width:${sc}%;background:${ac.color}"></div></div>
      <div class="axis-keys">${keysHtml}</div>
    </div>`;
  }).join('');

  const bestAx  = axList.reduce((b, ax) => axScores[ax] > axScores[b] ? ax : b);
  const worstAx = axList.reduce((w, ax) => axScores[ax] < axScores[w] ? ax : w);

  document.getElementById('analyse-output').innerHTML = `
  <div class="analyse-card">
    <div class="analyse-card-header">
      <div class="rapport-player-avatar" style="background:${colors.bg}">${getInitials(name)}</div>
      <div style="flex:1">
        <div class="rapport-player-name">${flag} ${name}</div>
        <div class="rapport-player-meta">
          <span class="rapport-meta-tag"><i class="ph ph-shield"></i> ${club}</span>
          <span class="rapport-meta-tag pos-badge pos-${type}">${pos}</span>
          <span class="rapport-meta-tag"><i class="ph ph-calendar"></i> ${age}</span>
          <span class="rapport-meta-tag" style="background:var(--accent-blue)15; color:var(--accent-blue)">
            <i class="ph ph-users"></i> vs ${peers.length} ${type}s (${player['League']})
          </span>
        </div>
      </div>
      <div style="text-align:center">
        <div style="font-family:var(--font-display);font-size:42px;font-weight:900;color:${gColor};line-height:1">${globalScore}</div>
        <div style="font-size:10px;color:var(--text-muted);letter-spacing:1px">SCORE SAISONNIER</div>
      </div>
    </div>

    <div class="rapport-sections">

      <!-- SECTION 1: PERCENTILES -->
      <div class="rapport-section">
        <div class="rapport-section-header">
          <div class="rapport-section-num"><i class="ph ph-chart-bar"></i></div>
          <div class="rapport-section-title">Analyse Percentile — Saison ${player['League']}</div>
          <div class="rapport-section-subtitle">Performance relative aux ${peers.length} joueurs de même poste durant cette saison spécifiquement.</div>
        </div>
        <div class="pct-section">${pctRowsHtml}</div>
      </div>

      <!-- SECTION 2: AXES TACTIQUES -->
      <div class="rapport-section">
        <div class="rapport-section-header">
          <div class="rapport-section-num"><i class="ph-bold ph-aperture"></i></div>
          <div class="rapport-section-title">Force Relative par Axe — <span style="color:${gColor}">${globalScore}/100</span></div>
        </div>
        <div class="axes-grid">${axesHtml}</div>
        <div class="interp-box" style="margin-top:16px">
          Profil ${player['League']} : <strong style="color:${AXES_COLORS[bestAx].color}">${bestAx}</strong> est sa plus grande force (${axScores[bestAx]}/100) par rapport aux concurrents du poste.
          ${globalScore >= 70 ? 'Positionnement Élite dans la saison.' : globalScore >= 50 ? 'Performance solide — au-dessus de la masse.' : 'Profil en rodage pour cette saison.'}
        </div>
      </div>

      <!-- SECTION 3: SCATTER -->
      <div class="rapport-section">
        <div class="rapport-section-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px">
          <div>
            <div class="rapport-section-num"><i class="ph-bold ph-chart-line-up"></i></div>
            <div class="rapport-section-title">Nuage de Performance (Saison)</div>
            <div class="rapport-section-subtitle">Visualisation comparative vs Top 20 de ${player['League']}</div>
          </div>
          <div class="selector-wrap">
            <select id="scatter-type-select" class="sort-select" onchange="updateScatter(this.value)" style="background:var(--bg-card); padding:8px 12px; font-size:12px">
              ${presets.map(p => `<option value="${p.id}" ${p.id === currentScatterId ? 'selected' : ''}>${p.label}</option>`).join('')}
            </select>
          </div>
        </div>
        
        <div id="scatter-render-area">
          <!-- Dynamically updated by updateScatter() -->
        </div>
      </div>

    </div>
  </div>

  <div class="rapport-actions">
    <button class="btn-primary" onclick="showRadarFor(${player._id})">📡 Radar</button>
    <button class="btn-secondary" onclick="startCompareWith(${player._id})">⚖️ Comparer</button>
    <button class="btn-secondary" onclick="showPlayerDetail(${player._id})">📊 Fiche complète</button>
    <button class="btn-secondary" onclick="window.print()">🖨️ Imprimer</button>
  </div>`;

  updateScatter(currentScatterId);
}

function updateScatter(presetId) {
  currentScatterId = presetId;
  const player = analysePlayer;
  const type   = player._type;
  const presets = SCATTER_PRESETS[type] || SCATTER_PRESETS['Midfielder'];
  const preset  = presets.find(p => p.id === presetId) || presets[0];
  
  const peers = ALL_PLAYERS.filter(p => p._type === type && p['League'] === player['League']);
  const topData  = getTop20ForScatter(player, preset);
  const dotColors = ['#00e5a0','#3b82f6','#8b5cf6','#f59e0b','#ef4444','#ec4899','#10b981','#6366f1','#f43f5e','#84cc16'];
  
  const scatterDotsHtml = topData.map((d, i) => {
    // For scatter dots, we keep using the relative percentiles within the Top 20 group for visual distribution
    const left   = Math.round(d.x * 84 + 6);
    const bottom = Math.round(d.y * 74 + 10);
    const isMain = i < 10 || d.isTarget;
    const sz  = d.isTarget ? 16 : isMain ? 10 : 6;
    const col = d.isTarget ? '#00e5a0' : (dotColors[i] || 'rgba(255,255,255,0.2)');
    return `<div class="scatter-dot" style="left:${left}%;bottom:${bottom}%;width:${sz}px;height:${sz}px;background:${col};${d.isTarget?'border:2px solid #fff;z-index:10':''};opacity:${isMain?1:0.4}">
      <div class="scatter-dot-label">${d.player['Player'].split(' ').pop()} ${Math.round(d.x*100)}% / ${Math.round(d.y*100)}%</div>
    </div>`;
  }).join('');

  // Table only shows Top 5 + Target
  const tableData = topData.slice(0, 5);
  if (!tableData.find(d => d.isTarget)) tableData.push(topData.find(d => d.isTarget));

  const topTableHtml = tableData.map((d, i) => {
    const xP = Math.round(d.x * 100), yP = Math.round(d.y * 100);
    const actualIndex = topData.findIndex(td => td.player._id === d.player._id);
    const rnk = actualIndex === 0 ? '<i class="ph-fill ph-medal" style="color:#ffd700"></i>' : actualIndex === 1 ? '<i class="ph-fill ph-medal" style="color:#c0c0c0"></i>' : actualIndex === 2 ? '<i class="ph-fill ph-medal" style="color:#cd7f32"></i>' : '#' + (actualIndex + 1);
    const col = dotColors[actualIndex] || 'var(--text-muted)';
    return `<tr class="${d.isTarget ? 'highlight-row' : ''}">
      <td><span class="top5-rank" style="color:${col}">${rnk}</span></td>
      <td><div class="top5-name">${d.player['Player']}${d.isTarget ? ' ★' : ''}</div><div class="top5-club">${d.player['Team']}</div></td>
      <td><div style="font-family:var(--font-display);font-weight:700;color:#3b82f6">${xP}%</div><div class="top5-bar"><div class="top5-bar-fill" style="width:${xP}%;background:#3b82f6"></div></div></td>
      <td><div style="font-family:var(--font-display);font-weight:700;color:#00e5a0">${yP}%</div><div class="top5-bar"><div class="top5-bar-fill" style="width:${yP}%;background:#00e5a0"></div></div></td>
    </tr>`;
  }).join('');

  // Re-calculate seasonal percentiles for the textual interp box
  const sPctX = Math.round(getSeasonalStat(player, preset.x, peers) * 100);
  const sPctY = Math.round(getSeasonalStat(player, preset.y, peers) * 100);

  document.getElementById('scatter-render-area').innerHTML = `
    <div style="display:flex;gap:8px;align-items:flex-start;margin-top:20px">
      <div style="font-size:10px;color:var(--text-muted);writing-mode:vertical-rl;transform:rotate(180deg);padding-top:20px; text-transform:uppercase">${preset.y.replace(', %','')} ↑</div>
      <div style="flex:1">
        <div class="scatter-grid">${scatterDotsHtml}</div>
        <div class="scatter-axis-labels"><span>0%</span><span style="color:var(--text-muted);font-size:11px;text-transform:uppercase">← ${preset.x.replace(', %','')} →</span><span>100%</span></div>
      </div>
    </div>
    <div class="scatter-legend" style="margin-top:16px">
      ${tableData.map((d) => {
         const idx = topData.findIndex(td => td.player._id === d.player._id);
         return `<div class="scatter-legend-item"><div class="scatter-legend-dot" style="background:${dotColors[idx]||'#fff'};${d.isTarget?'border:2px solid #fff':''}"></div><span>${d.player['Player'].split(' ').pop()}${d.isTarget?' ★':''}</span></div>`;
      }).join('')}
    </div>
    <table class="top5-table" style="margin-top:24px">
      <thead><tr><th>#</th><th>Joueur</th><th style="color:#3b82f6">${preset.x.replace(' per 90','')}</th><th style="color:#00e5a0">${preset.y.replace(' per 90','')}</th></tr></thead>
      <tbody>${topTableHtml}</tbody>
    </table>
    <div class="interp-box" style="margin-top:24px">
      Sur la saison <strong>${player['League']}</strong>, <strong>${player['Player'].split(' ').pop()}</strong> est au <strong>${sPctX}e percentile</strong> pour ${preset.x.replace(', %','')} et au <strong>${sPctY}e percentile</strong> pour ${preset.y.replace(', %', '')}.
      ${sPctX > 75 && sPctY > 75 ? "Excellent positionnement saisonnier." : "Profil spécifique à exploiter selon le système."}
  `;
}

