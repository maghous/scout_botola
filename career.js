
// ============================================================
// ===== CAREER EVOLUTION ENGINE =====
// ============================================================

function generateCareer() {
  if (!careerPlayer) return;
  const player = careerPlayer;
  
  // Find all seasons for this player
  // Matching by name and birth country for robustness
  const history = ALL_PLAYERS.filter(p => 
    (p['Player'] || '').toLowerCase() === (player['Player'] || '').toLowerCase() &&
    p['Birth country'] === player['Birth country']
  ).sort((a,b) => {
    const sA = a['League'].split(' ').pop();
    const sB = b['League'].split(' ').pop();
    return sA.localeCompare(sB); // Ascending seasons
  });

  if (history.length === 0) return;

  const type = player._type;
  const colors = POS_COLORS[type];
  const lastScore = computeScore(history[history.length - 1]);
  const firstScore = computeScore(history[0]);
  const diff = lastScore - firstScore;

  // Evolution Stats
  const avgScore = Math.round(history.reduce((acc, p) => acc + computeScore(p), 0) / history.length);
  const bestSeason = [...history].sort((a,b) => computeScore(b) - computeScore(a))[0];
  
  // Timeline HTML
  const timelineHtml = history.map((h, i) => {
    const s = computeScore(h);
    const isActive = h['League'] === player['League'];
    const prevS = i > 0 ? computeScore(history[i-1]) : s;
    const trend = s - prevS;
    const trendIcon = trend > 2 ? 'ph-trend-up' : trend < -2 ? 'ph-trend-down' : 'ph-minus';
    const trendCol = trend > 2 ? '#00e5a0' : trend < -2 ? '#ef4444' : 'var(--text-muted)';
    
    return `
      <div class="career-timeline-item ${isActive ? 'active' : ''}">
        <div class="c-t-node" style="background:${s >= 70 ? 'var(--accent-green)' : s >= 50 ? 'var(--accent-blue)' : 'var(--accent-orange)'}"></div>
        <div class="c-t-content">
          <div class="c-t-season">${h['League'].split(' ').pop()}</div>
          <div class="c-t-team">${h['Team']}</div>
          <div class="c-t-stats">
            <div class="c-t-score-box">
              <span class="c-t-score">${s}</span>
              <span class="c-t-trend" style="color:${trendCol}"><i class="ph ${trendIcon}"></i></span>
            </div>
          </div>
        </div>
      </div>`;
  }).join('');

  // Growth Chart Simulation (Visual only)
  const chartPoints = history.map((h, i) => {
      const x = (i / (history.length - 1 || 1)) * 100;
      const y = 100 - computeScore(h); // CSS bottom starts from 0 (0-100)
      return {x, y, score: computeScore(h)};
  });

  const svgPath = chartPoints.length > 1 
    ? `M ${chartPoints.map(p => `${p.x},${p.y}`).join(' L ')}`
    : '';

  document.getElementById('career-output').innerHTML = `
    <div class="career-container">
      <div class="career-header">
        <div class="rapport-player-avatar" style="background:${colors.bg}">${getInitials(player['Player'])}</div>
        <div style="flex:1">
          <div class="rapport-player-name">${getFlag(player['Birth country'])} ${player['Player']}</div>
          <div class="rapport-player-meta">
            <span class="rapport-meta-tag"><i class="ph ph-calendar"></i> ${history.length} Saisons en Botola</span>
            <span class="rapport-meta-tag pos-badge pos-${type}">${type}</span>
          </div>
        </div>
        <div class="career-summary-box">
          <div class="c-s-item">
            <div class="c-s-label">Stabilité</div>
            <div class="c-s-val">${avgScore}<small>/100</small></div>
          </div>
          <div class="c-s-item">
            <div class="c-s-label">Progression</div>
            <div class="c-s-val" style="color:${diff >= 0 ? 'var(--accent-green)' : 'var(--accent-red)'}">${diff > 0 ? '+' : ''}${diff} <small>pts</small></div>
          </div>
        </div>
      </div>

      <div class="career-grid">
        <!-- LEFT: TIMELINE -->
        <div class="career-timeline">
          <div class="detail-section-title"><i class="ph ph-clock-counter-clockwise"></i> Parcours Professionnel</div>
          <div class="timeline-list">${timelineHtml}</div>
        </div>

        <!-- RIGHT: ANALYSIS -->
        <div class="career-analysis">
          <div class="detail-section-title"><i class="ph ph-graph"></i> Trajectoire de Performance</div>
          
          <div class="career-chart-wrap">
            <div class="career-chart-svg-wrap">
               <svg viewBox="0 0 100 100" preserveAspectRatio="none" style="width:100%; height:120px; overflow:visible">
                 <path d="${svgPath}" fill="none" stroke="var(--accent-blue)" stroke-width="2" vector-effect="non-scaling-stroke" />
                 ${chartPoints.map(p => `<circle cx="${p.x}" cy="${p.y}" r="3" fill="var(--accent-blue)" stroke="#0f172a" stroke-width="1" />`).join('')}
               </svg>
            </div>
            <div class="career-chart-labels">
              <span>${history[0]['League'].split(' ').pop()}</span>
              <span>${history[history.length-1]['League'].split(' ').pop()}</span>
            </div>
          </div>

          <div class="scout-advice-box" style="margin-top:24px">
            <div class="advice-header"><i class="ph-bold ph-shield-check"></i> ANALYSE LONGITUDINALE</div>
            <p class="advice-text">
              <strong>Pic de performance :</strong> Atteint en ${bestSeason['League'].split(' ').pop()} avec le club <strong>${bestSeason['Team']}</strong> (Score: ${computeScore(bestSeason)}).
              <br/><br/>
              ${history.length > 2 
                ? `Le joueur démontre une <strong>stabilité remarquable</strong> sur ${history.length} ans. Sa trajectoire est ${diff > 5 ? 'ascendante' : diff < -5 ? 'en léger déclin' : 'linéaire'}, ce qui en fait un profil ${diff >= 0 ? 'fiable pour un investissement futur' : 'intéressant pour son expérience'}.` 
                : `Profil avec un historique Botola limité (${history.length} records). L'analyse de progression est en cours de consolidation.`}
            </p>
          </div>

          <div class="career-milestones">
             <div class="milestone-item">
               <div class="m-icon"><i class="ph ph-star"></i></div>
               <div class="m-text"><strong>Meilleure Version :</strong> ${bestSeason['League'].split(' ').pop()}</div>
             </div>
             <div class="milestone-item">
               <div class="m-icon"><i class="ph ph-map-pin"></i></div>
               <div class="m-text"><strong>Clubs fréquentés :</strong> ${[...new Set(history.map(h => h['Team']))].length}</div>
             </div>
          </div>
        </div>
      </div>
    </div>

    <div class="rapport-actions">
       <button class="btn-primary" onclick="showRadarFor(${player._id})"><i class="ph ph-broadcast"></i> Voir Radar Actuel</button>
       <button class="btn-secondary" onclick="window.print()"><i class="ph ph-printer"></i> Exporter Historique</button>
    </div>
  `;
}
