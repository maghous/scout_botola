
// ============================================================
// ===== VERDICT SCOUT ENGINE =====
// ============================================================

let verdictPlayer = null;

const STYLE_MIRRORS = {
  'GK':       ['Manuel Neuer', 'Alisson Becker', 'Jan Oblak'],
  'Defender': ['Virgil van Dijk', 'Theo Hernandez', 'Achraf Hakimi'],
  'Midfielder': ['Kevin De Bruyne', 'Rodri', 'Luka Modric', 'Federico Valverde'],
  'Attacker':  ['Erling Haaland', 'Vinícius Júnior', 'Mohamed Salah', 'Harry Kane']
};

const SYSTEM_WEIGHTS = {
  '4-3-3':    { def: 0.3, prog: 0.4, crea: 0.3 },
  '4-2-3-1':  { def: 0.4, prog: 0.3, crea: 0.3 },
  '3-5-2':    { def: 0.4, prog: 0.4, crea: 0.2 },
  '4-4-2':    { def: 0.5, prog: 0.3, crea: 0.2 },
};

// Search wiring
const verdictSearchEl   = document.getElementById('verdict-search');
const verdictDropdownEl = document.getElementById('verdict-dropdown');
const generateVerdictBtn = document.getElementById('generate-verdict-btn');

verdictSearchEl.addEventListener('input', () => {
  const q = verdictSearchEl.value.toLowerCase().trim();
  if (!q) { verdictDropdownEl.classList.remove('open'); return; }
  const matches = ALL_PLAYERS.filter(p => 
    (p['Player'] || '').toLowerCase().includes(q) || 
    (p['Team'] || '').toLowerCase().includes(q)
  ).sort((a,b) => {
    const sA = a['League'].split(' ').pop();
    const sB = b['League'].split(' ').pop();
    if(sB !== sA) return sB.localeCompare(sA);
    return (a['Player'] || '').localeCompare(b['Player'] || '');
  }).slice(0, 10);
  verdictDropdownEl.innerHTML = matches.map(p => `
    <div class="dropdown-item" onclick="selectVerdictPlayer(${p._id})">
      <div class="dropdown-item-name">${p['Player']} ${getFlag(p['Birth country'])}</div>
      <div class="dropdown-item-sub">
        <i class="ph ph-shield"></i> ${p['Team']} · <i class="ph ph-calendar"></i> ${p['League'].split(' ').pop()} · ${p._type}
      </div>
    </div>`).join('');
  verdictDropdownEl.classList.toggle('open', matches.length > 0);
});

document.addEventListener('click', (e) => {
  if (!verdictSearchEl.contains(e.target) && !verdictDropdownEl.contains(e.target))
    verdictDropdownEl.classList.remove('open');
});

function selectVerdictPlayer(id) {
  verdictPlayer = ALL_PLAYERS.find(p => p._id === id);
  verdictDropdownEl.classList.remove('open');
  verdictSearchEl.value = verdictPlayer ? verdictPlayer['Player'] : '';
  generateVerdictBtn.disabled = !verdictPlayer;
}

// Market Peers Logic
function getMarketPeers(player) {
  const type = player._type;
  return ALL_PLAYERS
    .filter(p => p._type === type && p._id !== player._id && p['League'] === player['League'])
    .sort((a,b) => computeScore(b) - computeScore(a))
    .slice(0, 3);function getStyleMirror(player) {
  const type = player._type;
  const xG = getSeasonalStat(player, 'npxG per 90');
  const xA = getSeasonalStat(player, 'xA per 90');
  const progRun = getSeasonalStat(player, 'Progressive runs per 90');
  const progPass = getSeasonalStat(player, 'Progressive passes per 90');
  const defDuel = getSeasonalStat(player, 'Defensive duels won, %');
  const aerial = getSeasonalStat(player, 'Aerial duels won, %');
  const saves = getSeasonalStat(player, 'Save rate, %');

  if (type === 'GK') {
    if (getSeasonalStat(player, 'Exits per 90') > 0.6) return 'Manuel Neuer';
    if (saves > 0.75) return 'Jan Oblak';
    return 'Alisson Becker';
  }
  if (type === 'Defender') {
    if (progRun > 0.6) return 'Achraf Hakimi';
    if (progPass > 0.65) return 'Virgil van Dijk';
    return 'Theo Hernandez';
  }
  if (type === 'Midfielder') {
    if (xA > 0.65) return 'Kevin De Bruyne';
    if (defDuel > 0.65) return 'Rodri';
    if (progPass > 0.7) return 'Luka Modric';
    return 'Federico Valverde';
  }
  if (type === 'Attacker') {
    if (xG > 0.7) return 'Erling Haaland';
    if (getSeasonalStat(player, 'Successful dribbles, %') > 0.65) return 'Vinícius Júnior';
    if (xA > 0.6) return 'Mohamed Salah';
    return 'Harry Kane';
  }
  return 'Inconnu';
}

function getRiskAnalysis(player) {
  const type = player._type;
  const score = computeScore(player);
  const age = parseFloat(player['Age']) || 25;
  
  const stats = [
    { key: 'Defensive duels won, %', label: 'Défense 1v1' },
    { key: 'Aerial duels won, %', label: 'Jeu aérien' },
    { key: 'Progressive passes per 90', label: 'Relance' },
    { key: 'npxG per 90', label: 'Finition' },
    { key: 'xA per 90', label: 'Créativité' },
    { key: 'Duels won, %', label: 'Impact Physique' }
  ];
  
  // Find the weakest stat among relevant ones
  const worst = stats.sort((a, b) => getSeasonalStat(player, a.key) - getSeasonalStat(player, b.key))[0];
  
  if (age > 32) return 'Âge avancé (Déclin physique)';
  if (age < 21) return 'Manque de maturité tactique';
  if (getSeasonalStat(player, worst.key) < 0.4) return `Lacune : ${worst.label}`;
  if (score > 75) return 'Coût de transfert élevé';
  
  return 'Adaptation au système';
}

function generateVerdict() {
  if (!verdictPlayer) return;
  const player = verdictPlayer;
  const sys = document.getElementById('verdict-system-select').value;
  const weights = SYSTEM_WEIGHTS[sys];
  const type = player._type;
  const colors = POS_COLORS[type];

  // 1. Comparison vs Market
  const peers = getMarketPeers(player);
  const targetScore = computeScore(player);
  
  const marketHtml = peers.map(p => {
    // These compute scores use seasonal percentiles now
    const pDef = Math.round(AXES_DEF[type]['Défense'].reduce((s, k) => s + getSeasonalStat(p, k), 0) / AXES_DEF[type]['Défense'].length * 100);
    const pProg = Math.round(AXES_DEF[type]['Progression'].reduce((s, k) => s + getSeasonalStat(p, k), 0) / AXES_DEF[type]['Progression'].length * 100);
    const pCrea = Math.round(AXES_DEF[type]['Création'].reduce((s, k) => s + getSeasonalStat(p, k), 0) / AXES_DEF[type]['Création'].length * 100);
    const pGlob = computeScore(p);
    const pRole = inferRole(p).role;
    const diff = targetScore - pGlob;
    
    let advantage = "";
    if (diff > 5) advantage = "Niveau supérieur";
    else if (diff < -5) advantage = "Alternative premium";
    else {
      const tProg = Math.round(AXES_DEF[type]['Progression'].reduce((s, k) => s + getSeasonalStat(player, k), 0) / AXES_DEF[type]['Progression'].length * 100);
      advantage = tProg > pProg ? "Meilleure relance" : "Plus stable déf.";
    }
    
    return `<tr>
      <td><div class="market-player-info"><span class="market-name">${p['Player']}</span><span class="market-sub">${p['Team']} · ${p['Age'] || '??'} ans</span></div></td>
      <td><div class="market-scores">
        <span class="m-score" style="color:#ef4444">${pDef}</span>
        <span class="m-score" style="color:#3b82f6">${pProg}</span>
        <span class="m-score" style="color:#8b5cf6">${pCrea}</span>
      </div></td>
      <td><span style="font-weight:900; color:${pGlob > 70 ? 'var(--accent-green)' : 'white'}">${pGlob}</span></td>
      <td><span class="market-sub">${pRole}</span></td>
      <td style="font-size:11px; color:var(--text-muted)">${advantage}</td>
    </tr>`;
  }).join('');

  // 2. Weighted Score
  const scoreDef = Math.round(AXES_DEF[type]['Défense'].reduce((s, k) => s + getSeasonalStat(player, k), 0) / AXES_DEF[type]['Défense'].length * 100);
  const scoreProg = Math.round(AXES_DEF[type]['Progression'].reduce((s, k) => s + getSeasonalStat(player, k), 0) / AXES_DEF[type]['Progression'].length * 100);
  const scoreCrea = Math.round(AXES_DEF[type]['Création'].reduce((s, k) => s + getSeasonalStat(player, k), 0) / AXES_DEF[type]['Création'].length * 100);
  const finalWeighted = Math.round((scoreDef * weights.def) + (scoreProg * weights.prog) + (scoreCrea * weights.crea));
  const fwColor = finalWeighted >= 75 ? 'var(--accent-green)' : finalWeighted >= 55 ? 'var(--accent-blue)' : 'var(--accent-red)';
  const recommendation = finalWeighted >= 70 ? 'Recruter maintenant' : finalWeighted >= 50 ? 'Observer 1 mois' : 'Écarter';
  const badgeClass = finalWeighted >= 70 ? 'badge-recruit' : finalWeighted >= 50 ? 'badge-watch' : 'badge-discard';

  // 3. Radar Superposé (Textual)
  const radarDescHtml = peers.slice(0, 2).map(p => {
    const progDiff = Math.round((getSeasonalStat(player, 'Progressive passes per 90') - getSeasonalStat(p, 'Progressive passes per 90')) * 100);
    const duelDiff = Math.round((getSeasonalStat(player, 'Duels won, %') - getSeasonalStat(p, 'Duels won, %')) * 100);
    
    return `<div class="radar-comp-item">
      <div class="radar-comp-header"><i class="ph-bold ph-swords"></i> vs ${p['Player']} (${p['Team']})</div>
      <p class="radar-comp-text">
        ${player['Player'].split(' ').pop()} ${progDiff >= 0 ? 'domine' : 'est devancé'} sur les <strong>passes progressives</strong> (${progDiff > 0 ? '+' : ''}${progDiff}%) 
        et affiche un différentiel de <strong>${duelDiff > 0 ? '+' : ''}${duelDiff}%</strong> sur l'impact physique (duels). 
        ${Math.abs(progDiff) > 15 ? 'Le contraste créatif est majeur entre ces deux profils.' : 'Les profils sont statistiquement proches sur la phase de relance.'}
      </p>
    </div>`;
  }).join('');

  // 4. Final Verdict Box info
  const age = parseFloat(player['Age']) || 25;
  const windows = age < 24 ? ['Hiver (Investissement)', 'Été (Futur)', 'Été'] : ['Été', 'Hiver (Renfort)', 'Été'];
  const windowIdx = player._id % 2; 
  
  const ageFactor = age < 23 ? 1.5 : age > 30 ? 0.6 : 1.0;
  const marketValRaw = (targetScore * 18 * ageFactor).toFixed(0);
  const marketVal = marketValRaw > 1000 ? (marketValRaw/1000).toFixed(1) + "M €" : marketValRaw + "0k €";
  const risk = getRiskAnalysis(player);
  
  // 5. Historical Analysis
  const playerHistory = ALL_PLAYERS.filter(p => 
    (p['Player'] || '').toLowerCase() === player['Player'].toLowerCase() &&
    (p['Birth country'] === player['Birth country'])
  ).sort((a,b) => {
    const sA = a['League'].split(' ').pop();
    const sB = b['League'].split(' ').pop();
    return sA.localeCompare(sB);
  });

  const historyHtml = playerHistory.map(h => {
    const s = computeScore(h);
    const isCurrent = h['League'] === player['League'];
    return `
    <div class="verdict-history-item" style="${isCurrent ? 'border-color:var(--accent-green); background:rgba(0,229,160,0.05)' : ''}">
      <div class="v-h-season">${h['League'].split(' ').pop()}</div>
      <div class="v-h-team">${h['Team']}</div>
      <div class="v-h-score" style="color:${s >= 70 ? 'var(--accent-green)' : s >= 45 ? 'var(--accent-blue)' : 'var(--accent-orange)'}">${s}</div>
    </div>`;
  }).join('');

  const scores = playerHistory.map(h => computeScore(h));
  const avgHistScore = Math.round(scores.reduce((a,b) => a+b, 0) / scores.length);
  const trend = playerHistory.length > 1 
    ? (computeScore(player) - computeScore(playerHistory[playerHistory.length - 2]))
    : 0;
  const trendIcon = trend > 3 ? 'ph-trend-up' : trend < -3 ? 'ph-trend-down' : 'ph-equals';
  const trendColor = trend > 3 ? 'var(--accent-green)' : trend < -3 ? 'var(--accent-red)' : 'var(--text-muted)';

  // Stability Logic
  const stability = playerHistory.length >= 3 ? "Haute (Vétéran Botola)" : playerHistory.length >= 2 ? "Moyenne (Confirmé)" : "Basse (Nouveau)";
  const consistency = scores.length > 1 ? (Math.max(...scores) - Math.min(...scores) < 10 ? "Trés Régulier" : "Irrégulier") : "N/A";

  document.getElementById('verdict-output').innerHTML = `
    <div class="verdict-card">
      <div class="verdict-header">
        <div class="rapport-player-avatar" style="background:${colors.bg}">${getInitials(player['Player'])}</div>
        <div style="flex:1">
          <div class="rapport-player-name">${getFlag(player['Birth country'])} ${player['Player']}</div>
          <div class="market-sub">${player['Team']} · ${player._type}</div>
          <div style="margin-top:12px"><span class="recommendation-badge ${badgeClass}">${recommendation}</span></div>
        </div>
        <div class="final-verdict-box" style="margin-top:0; padding:16px 24px; border-color:var(--accent-blue); background:rgba(59,130,246,0.05)">
          <div style="font-size:11px; font-weight:800; color:var(--accent-blue); text-transform:uppercase; letter-spacing:1px; margin-bottom:4px">Indice de Confiance</div>
          <div style="font-family:var(--font-display); font-size:20px; font-weight:900; color:#fff">${playerHistory.length > 2 ? 'ÉLEVÉ' : 'MODÉRÉ'} <span style="font-size:12px; font-weight:400; color:var(--text-muted)">basé sur ${playerHistory.length} saisons</span></div>
        </div>
      </div>

      <div class="verdict-grid">
        <!-- LEFT: MARKET & HISTORY -->
        <div>
          <div class="detail-section-title"><i class="ph ph-trend-up"></i> Comparaison vs Marché (${player['League']})</div>
          <table class="market-table">
            <thead>
              <tr><th>Concurrent</th><th>DEF/PRG/ATK</th><th>GLOB</th><th>Profil</th><th>Avantage</th></tr>
            </thead>
            <tbody>${marketHtml}</tbody>
          </table>

          <div style="margin-top:32px">
            <div class="detail-section-title" style="margin-bottom:16px"><i class="ph ph-clock-counter-clockwise"></i> Rapport de Stabilité Professionnelle</div>
            <div style="display:flex; gap:10px; overflow-x:auto; padding-bottom:12px">
              ${historyHtml}
            </div>
            
            <div class="scout-advice-box">
              <div class="advice-header"><i class="ph-bold ph-shield-check"></i> NOTE DU SCOUT</div>
              <div class="advice-grid">
                <div class="advice-item">
                  <div class="adv-label">Régularité</div>
                  <div class="adv-val" style="color:${consistency === 'Trés Régulier' ? 'var(--accent-green)' : 'white'}">${consistency}</div>
                </div>
                <div class="advice-item">
                  <div class="adv-label">Moyenne Historique</div>
                  <div class="adv-val">${avgHistScore}/100</div>
                </div>
                <div class="advice-item">
                  <div class="adv-label">Fiabilité Système</div>
                  <div class="adv-val">${stability}</div>
                </div>
                <div class="advice-item">
                  <div class="adv-label">Progression</div>
                  <div class="adv-val" style="color:${trendColor}">${trend > 0 ? '+' : ''}${trend} pts</div>
                </div>
              </div>
              <p class="advice-text">
                ${playerHistory.length > 2 
                  ? `Le joueur possède une connaissance approfondie de la Botola. Sa moyenne de <strong>${avgHistScore}</strong> sur plusieurs saisons suggère une adaptation immédiate.` 
                  : `Joueur relativement nouveau dans le circuit Botola. Bien que performant cette saison, le recul statistique est limité.`}
                ${consistency === 'Trés Régulier' ? 'Ses performances sont linéairement stables, ce qui réduit le risque d\'erreur au recrutement.' : 'On note des fluctuations de niveau ; une analyse psychologique ou contextuelle du club est recommandée.'}
              </p>
            </div>
          </div>
        </div>

        <!-- RIGHT: WEIGHTED SCORE -->
        <div>
          <div class="weighted-score-card">
            <div class="detail-section-title"><i class="ph ph-target"></i> Score Global Pondéré (${sys})</div>
            <div class="weighted-circle" style="border-color:${fwColor}; color:${fwColor}">
              <div class="weighted-val">${finalWeighted}</div>
              <div class="weighted-lbl">/100</div>
            </div>
            <div class="weight-breakdown">
              <div class="weight-row"><span><i class="ph ph-shield"></i> Défense</span><span>${(weights.def*100).toFixed(0)}%</span></div>
              <div class="weight-row"><span><i class="ph ph-trend-up"></i> Progression</span><span>${(weights.prog*100).toFixed(0)}%</span></div>
              <div class="weight-row"><span><i class="ph ph-magic-wand"></i> Création/Finition</span><span>${(weights.crea*100).toFixed(0)}%</span></div>
            </div>
          </div>

          <div class="final-verdict-box">
            <div class="verdict-title"><i class="ph ph-diamond"></i> Verdict Final Antigravity</div>
            <div class="verdict-points">
              <div class="v-point"><span class="v-label">Fenêtre idéale</span><span class="v-value">${windows[windowIdx]}</span></div>
              <div class="v-point"><span class="v-label">Valeur Est.</span><span class="v-value">${marketVal}</span></div>
              <div class="v-point"><span class="v-label">Risque principal</span><span class="v-value" style="color:var(--accent-orange)">${risk}</span></div>
              <div class="v-point"><span class="v-label">Disponibilité</span><span class="v-value">Sous contrat</span></div>
            </div>
            <div class="v-summary" style="border-left:3px solid var(--accent-green); padding-left:16px; margin-top:24px; background:rgba(0,229,160,0.03)">
              "Basé sur <strong>${playerHistory.length} saisons</strong> de données, ce profil <strong>${inferRole(player).role}</strong> affiche une ${consistency.toLowerCase()}. ${finalWeighted > 70 ? 'Recommandation forte : Signature stratégique.' : 'Recommandation : Profil de complément.'}"
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="rapport-actions">
       <button class="btn-primary" onclick="window.print()"><i class="ph ph-printer"></i> Générer PDF de Recrutement</button>
       <button class="btn-secondary" onclick="navigateTo('players')"><i class="ph ph-magnifying-glass"></i> Nouvelles cibles</button>
    </div>
  `;
}
