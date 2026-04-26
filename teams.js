
// ============================================================
// ===== TEAMS PERFORMANCE ENGINE =====
// ============================================================

function getTeamData() {
  const teams = {};
  const season = document.getElementById('season-select').value;
  
  ALL_PLAYERS.filter(p => p['League'] === season).forEach(p => {
    const teamName = p['Team'] || 'Inconnu';
    if (!teams[teamName]) {
      teams[teamName] = {
        name: teamName,
        players: [],
        avgScore: 0,
        atkPower: 0,
        defStability: 0,
        creativity: 0,
        physical: 0,
        avgAge: 0,
        eliteCount: 0,
        style: ""
      };
    }
    teams[teamName].players.push(p);
  });

  const teamList = Object.values(teams).map(t => {
    const pCount    = t.players.length;
    t.avgScore      = Math.round(t.players.reduce((s, p) => s + computeScore(p), 0) / pCount);
    t.atkPower      = Math.round(t.players.reduce((s, p) => s + (getStat(p, 'npxG per 90') + getStat(p, 'Shots per 90') + getStat(p, 'Touches in box per 90')) / 3 * 100, 0) / pCount);
    t.defStability  = Math.round(t.players.reduce((s, p) => s + (getStat(p, 'Defensive duels won, %') + getStat(p, 'PAdj Interceptions') + getStat(p, 'Successful defensive actions per 90')) / 3 * 100, 0) / pCount);
    t.creativity    = Math.round(t.players.reduce((s, p) => s + (getStat(p, 'xA per 90') + getStat(p, 'Smart passes per 90') + getStat(p, 'Shot assists per 90')) / 3 * 100, 0) / pCount);
    t.physical      = Math.round(t.players.reduce((s, p) => s + (getStat(p, 'Aerial duels won, %') + getStat(p, 'Duels won, %')) / 2 * 100, 0) / pCount);
    t.avgAge        = (t.players.reduce((s, p) => s + (parseFloat(p['Age']) || 25), 0) / pCount).toFixed(1);
    t.eliteCount    = t.players.filter(p => computeScore(p) >= 70).length;
    t.topPlayers    = [...t.players].sort((a,b) => computeScore(b) - computeScore(a)).slice(0, 3);
    
    // Identity Logic
    if (t.atkPower > 65 && t.creativity > 60) t.style = "Domination Offensive";
    else if (t.defStability > 65 && t.physical > 60) t.style = "Solidité Défensive";
    else if (t.creativity > 60) t.style = "Jeu de Transition";
    else if (t.physical > 65) t.style = "Impact Physique";
    else t.style = "Équilibre Tactique";

    return t;
  });

  return teamList;
}



function renderTeamsPage() {
  const container = document.getElementById('teams-dashboard');
  if (!container) return;

  const sortSelect = document.getElementById('team-sort-select');
  const sort = sortSelect ? sortSelect.value : 'score';
  
  let teams = getTeamData();
  if (!teams || teams.length === 0) return;

  // Populate comparison selects based on current season teams
  const selA = document.getElementById('team-vs-a');
  const selB = document.getElementById('team-vs-b');
  if (selA && selB) {
    const sortedNames = [...teams].sort((a,b) => a.name.localeCompare(b.name));
    const options = sortedNames.map(t => `<option value="${t.name.replace(/"/g, '&quot;')}">${t.name}</option>`).join('');
    // Preserve selection if possible
    const prevA = selA.value;
    const prevB = selB.value;
    selA.innerHTML = '<option value="">Sélectionnez Club A</option>' + options;
    selB.innerHTML = '<option value="">Sélectionnez Club B</option>' + options;
    selA.value = prevA;
    selB.value = prevB;
  }

  if (sort === 'score') teams.sort((a,b) => b.avgScore - a.avgScore);
  else if (sort === 'attack') teams.sort((a,b) => b.atkPower - a.atkPower);
  else if (sort === 'defense') teams.sort((a,b) => b.defStability - a.defStability);
  else if (sort === 'elite') teams.sort((a,b) => b.eliteCount - a.eliteCount);

  container.innerHTML = teams.map(t => {
    const escapedName = t.name.replace(/'/g, "\\'");
    const eliteRatio = Math.round((t.eliteCount / t.players.length) * 100);
    
    return `
    <div class="team-card">
      <div class="team-card-header" onclick="quickSelectTeam('${escapedName}')" style="cursor:pointer" title="Comparer ce club">
        <div style="flex:1">
          <div class="team-card-name">${t.name}</div>
          <div class="team-style-badge"><i class="ph ph-strategy"></i> ${t.style}</div>
        </div>
        <div style="text-align:right">
          <div style="font-family:var(--font-display); font-size:28px; font-weight:900; color:var(--accent-green)">${t.avgScore}</div>
          <div style="font-size:9px; color:var(--text-muted); letter-spacing:1px">INDICE GLOBAL</div>
        </div>
      </div>

      <div class="team-meta-flex">
        <span><i class="ph ph-users-three"></i> ${t.players.length} Prospectus</span>
        <span><i class="ph ph-calendar"></i> ${t.avgAge} ans (moy)</span>
        <span><i class="ph ph-crown"></i> ${t.eliteCount} Élites</span>
      </div>

      <div class="team-stats-grid">
        <div class="team-stat-item">
          <div class="team-stat-val" style="color:var(--accent-red)">${t.atkPower}</div>
          <div class="team-stat-lbl">Attaque</div>
          <div class="team-radar-mini"><div class="team-radar-fill" style="width:${t.atkPower}%; background:var(--accent-red)"></div></div>
        </div>
        <div class="team-stat-item">
          <div class="team-stat-val" style="color:var(--accent-blue)">${t.defStability}</div>
          <div class="team-stat-lbl">Défense</div>
          <div class="team-radar-mini"><div class="team-radar-fill" style="width:${t.defStability}%; background:var(--accent-blue)"></div></div>
        </div>
        <div class="team-stat-item">
          <div class="team-stat-val" style="color:var(--accent-purple)">${t.creativity}</div>
          <div class="team-stat-lbl">Création</div>
          <div class="team-radar-mini"><div class="team-radar-fill" style="width:${t.creativity}%; background:var(--accent-purple)"></div></div>
        </div>
        <div class="team-stat-item">
          <div class="team-stat-val" style="color:var(--accent-orange)">${t.physical}</div>
          <div class="team-stat-lbl">Physique</div>
          <div class="team-radar-mini"><div class="team-radar-fill" style="width:${t.physical}%; background:var(--accent-orange)"></div></div>
        </div>
      </div>

      <div class="team-top-players">
        <div class="team-section-title"><i class="ph-bold ph-diamond"></i> Top Talents</div>
        ${t.topPlayers.map((p, i) => `
          <div class="team-player-row" onclick="showPlayerDetail(${p._id})">
            <span class="t-p-rank">#${i+1}</span>
            <span class="t-p-name">${p['Player']}</span>
            <span class="t-p-score" style="color:${computeScore(p) >= 70 ? 'var(--accent-green)' : 'white'}">${computeScore(p)}</span>
          </div>
        `).join('')}
      </div>
    </div>`;
  }).join('');
}

function quickSelectTeam(name) {
  const selA = document.getElementById('team-vs-a');
  const selB = document.getElementById('team-vs-b');
  if (!selA || !selB) return;

  if (!selA.value) selA.value = name;
  else if (!selB.value || selB.value !== name) selB.value = name;
  else selA.value = name; // Toggle/Shift if both filled or same
  
  compareTeams();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function compareTeams() {
  const selA = document.getElementById('team-vs-a');
  const selB = document.getElementById('team-vs-b');
  const resultDiv = document.getElementById('team-vs-result');
  if (!selA || !selB || !resultDiv) return;

  const nameA = selA.value;
  const nameB = selB.value;
  
  if (!nameA || !nameB) {
    resultDiv.innerHTML = '<div style="text-align:center; color:var(--text-muted); font-size:13px; padding:20px; border:1px dashed var(--border); border-radius:var(--radius-md)">Sélectionnez deux clubs pour comparer leur rendement global.</div>';
    return;
  }

  const teams = getTeamData();
  const tA = teams.find(t => t.name === nameA);
  const tB = teams.find(t => t.name === nameB);

  if (!tA || !tB) return;

  const wins = (valA, valB) => valA > valB ? '<i class="ph-bold ph-caret-up" style="color:var(--accent-green)"></i>' : '';

  resultDiv.innerHTML = `
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 24px; animation: fadeIn 0.4s easeOut">
      <!-- CLUB A -->
      <div style="background:rgba(255,255,255,0.03); padding:24px; border-radius:var(--radius-lg); border-left:4px solid var(--accent-blue)">
        <div style="font-family:var(--font-display); font-size:20px; font-weight:800; margin-bottom:8px; color:var(--accent-blue)">${tA.name}</div>
        <div class="team-style-badge" style="margin-bottom:16px"><i class="ph ph-strategy"></i> ${tA.style}</div>
        
        <div class="weight-row" style="margin-bottom:8px"><span>Indice Global</span> <strong style="color:#fff">${tA.avgScore} ${wins(tA.avgScore, tB.avgScore)}</strong></div>
        <div class="weight-row" style="margin-bottom:8px"><span>Force Attaque</span> <strong style="color:#fff">${tA.atkPower} ${wins(tA.atkPower, tB.atkPower)}</strong></div>
        <div class="weight-row" style="margin-bottom:8px"><span>Solidité Déf.</span> <strong style="color:#fff">${tA.defStability} ${wins(tA.defStability, tB.defStability)}</strong></div>
        <div class="weight-row" style="margin-bottom:8px"><span>Volume Créatif</span> <strong style="color:#fff">${tA.creativity} ${wins(tA.creativity, tB.creativity)}</strong></div>
        <div class="weight-row" style="margin-bottom:8px"><span>Impact Physique</span> <strong style="color:#fff">${tA.physical} ${wins(tA.physical, tB.physical)}</strong></div>
        
        <div style="margin-top:20px; font-size:12px; color:var(--text-muted); border-top:1px solid rgba(255,255,255,0.05); padding-top:12px">
          MEILLEUR ESPOIR : <span style="color:var(--accent-green)">${tA.topPlayers[0]['Player']}</span> (${computeScore(tA.topPlayers[0])})
          <br>ÂGE MOYEN : <span style="color:white">${tA.avgAge} ans</span>
        </div>
      </div>
      <!-- CLUB B -->
      <div style="background:rgba(255,255,255,0.03); padding:24px; border-radius:var(--radius-lg); border-left:4px solid var(--accent-orange)">
        <div style="font-family:var(--font-display); font-size:20px; font-weight:800; margin-bottom:8px; color:var(--accent-orange)">${tB.name}</div>
        <div class="team-style-badge" style="margin-bottom:16px"><i class="ph ph-strategy"></i> ${tB.style}</div>
        
        <div class="weight-row" style="margin-bottom:8px"><span>Indice Global</span> <strong style="color:#fff">${tB.avgScore} ${wins(tB.avgScore, tA.avgScore)}</strong></div>
        <div class="weight-row" style="margin-bottom:8px"><span>Force Attaque</span> <strong style="color:#fff">${tB.atkPower} ${wins(tB.atkPower, tA.atkPower)}</strong></div>
        <div class="weight-row" style="margin-bottom:8px"><span>Solidité Déf.</span> <strong style="color:#fff">${tB.defStability} ${wins(tB.defStability, tA.defStability)}</strong></div>
        <div class="weight-row" style="margin-bottom:8px"><span>Volume Créatif</span> <strong style="color:#fff">${tB.creativity} ${wins(tB.creativity, tA.creativity)}</strong></div>
        <div class="weight-row" style="margin-bottom:8px"><span>Impact Physique</span> <strong style="color:#fff">${tB.physical} ${wins(tB.physical, tA.physical)}</strong></div>
        
        <div style="margin-top:20px; font-size:12px; color:var(--text-muted); border-top:1px solid rgba(255,255,255,0.05); padding-top:12px">
          MEILLEUR ESPOIR : <span style="color:var(--accent-green)">${tB.topPlayers[0]['Player']}</span> (${computeScore(tB.topPlayers[0])})
          <br>ÂGE MOYEN : <span style="color:white">${tB.avgAge} ans</span>
        </div>
      </div>
    </div>
  `;
}


// Ensure the page renders when navigated to
document.addEventListener('click', (e) => {
  const link = e.target.closest('.nav-link');
  if (link && link.dataset.page === 'teams') {
    setTimeout(renderTeamsPage, 10);
  }
});

