const STATS = [
  { key: 'aciertos',  label: 'Aciertos' },
  { key: 'enforzado', label: 'Error no forz.' },
  { key: 'eforzado',  label: 'Error forzado' },
  { key: 'saque',     label: 'Saque directo' },
  { key: 'doble',     label: 'Doble falta' },
];

const PTS_SEQ = [0, 15, 30, 40];
let players, ptsA, ptsB, gamesA, gamesB, setsA, setsB, setHistory, currentSet, matchOver, totalSets, setsToWin;
let selectedFormat = 3;

function selectFormat(n) {
  selectedFormat = n;
  document.getElementById('fmt-3').classList.toggle('selected', n === 3);
  document.getElementById('fmt-5').classList.toggle('selected', n === 5);
}

function clearError(id) {
  document.getElementById(id).classList.remove('error');
  document.getElementById('err-' + id).classList.remove('visible');
}

function validateSetup() {
  const ids = ['p1','p2','p3','p4'];
  let valid = true;
  ids.forEach(id => {
    const val = document.getElementById(id).value.trim();
    if (!val) {
      document.getElementById(id).classList.add('error');
      document.getElementById('err-' + id).classList.add('visible');
      valid = false;
    }
  });
  return valid;
}

function initStats() { return Object.fromEntries(STATS.map(s => [s.key, 0])); }

function buildSbGrid(numSets) {
  const cols = `1fr repeat(${numSets},32px) 52px`;
  document.getElementById('sb-header').style.gridTemplateColumns = cols;
  document.getElementById('sb-row-a').style.gridTemplateColumns = cols;
  document.getElementById('sb-row-b').style.gridTemplateColumns = cols;

  let hdr = '<div></div>';
  for (let s = 1; s <= numSets; s++) hdr += `<div class="sb-col-label">S${s}</div>`;
  hdr += '<div class="sb-col-label">Punto</div>';
  document.getElementById('sb-header').innerHTML = hdr;

  ['a','b'].forEach(t => {
    const row = document.getElementById(`sb-row-${t}`);
    let html = `<div class="sb-team" id="sb-name-${t}"></div>`;
    for (let s = 1; s <= numSets; s++) html += `<div class="sb-set" id="sb-s${s}-${t}">–</div>`;
    html += `<div class="sb-pts ${t}" id="sb-pts-${t}">0</div>`;
    row.innerHTML = html;
  });
}

function startMatch() {
  if (!validateSetup()) return;

  const names = ['p1','p2','p3','p4'].map(id => document.getElementById(id).value.trim());
  players = [
    { name: names[0], team: 'a', stats: initStats() },
    { name: names[1], team: 'a', stats: initStats() },
    { name: names[2], team: 'b', stats: initStats() },
    { name: names[3], team: 'b', stats: initStats() },
  ];
  ptsA = 0; ptsB = 0; gamesA = 0; gamesB = 0;
  setsA = 0; setsB = 0; setHistory = []; currentSet = 1; matchOver = false;
  totalSets = selectedFormat;
  setsToWin = selectedFormat === 3 ? 2 : 3;

  document.getElementById('format-badge').textContent = `Mejor de ${totalSets}`;
  buildSbGrid(totalSets);

  const na = players[0].name + ' / ' + players[1].name;
  const nb = players[2].name + ' / ' + players[3].name;
  document.getElementById('sb-name-a').textContent = na.length > 20 ? 'Eq. A' : na;
  document.getElementById('sb-name-b').textContent = nb.length > 20 ? 'Eq. B' : nb;

  renderStats();
  updateScoreboard();
  show('scr-match');
}

function ptsLabel(a, b) {
  if (a < 3 && b < 3) return [PTS_SEQ[a].toString(), PTS_SEQ[b].toString()];
  if (a >= 3 && b >= 3) {
    if (a === b) return ['Deuce', 'Deuce'];
    return a > b ? ['Ventaja', '–'] : ['–', 'Ventaja'];
  }
  return [PTS_SEQ[Math.min(a,3)].toString(), PTS_SEQ[Math.min(b,3)].toString()];
}

function updateScoreboard() {
  const [la, lb] = ptsLabel(ptsA, ptsB);
  const elA = document.getElementById('sb-pts-a');
  const elB = document.getElementById('sb-pts-b');
  elA.textContent = la; elB.textContent = lb;
  const isDeuce = la === 'Deuce';
  const advA = la === 'Ventaja', advB = lb === 'Ventaja';
  elA.className = 'sb-pts ' + (isDeuce ? 'deuce' : advA ? 'adv-a' : advB ? 'adv-a' : 'a');
  elB.className = 'sb-pts ' + (isDeuce ? 'deuce' : advB ? 'adv-b' : advA ? 'adv-b' : 'b');

  for (let s = 1; s <= totalSets; s++) {
    const sh = setHistory[s-1];
    const ea = document.getElementById(`sb-s${s}-a`);
    const eb = document.getElementById(`sb-s${s}-b`);
    if (!ea) continue;
    if (sh) {
      ea.textContent = sh.a; ea.className = 'sb-set won';
      eb.textContent = sh.b; eb.className = 'sb-set won';
    } else if (s === currentSet) {
      ea.textContent = gamesA; ea.className = 'sb-set current';
      eb.textContent = gamesB; eb.className = 'sb-set current';
    } else {
      ea.textContent = '–'; ea.className = 'sb-set';
      eb.textContent = '–'; eb.className = 'sb-set';
    }
  }
}

function addPoint(team) {
  if (matchOver) return;
  if (team === 'a') ptsA++; else ptsB++;
  const diff = ptsA - ptsB;
  let gameWon = null;
  if (ptsA >= 4 && diff >= 2) gameWon = 'a';
  else if (ptsB >= 4 && -diff >= 2) gameWon = 'b';

  if (gameWon) {
    ptsA = 0; ptsB = 0;
    if (gameWon === 'a') gamesA++; else gamesB++;
    const gDiff = gamesA - gamesB;
    let setWon = null;
    if (gamesA >= 6 && gDiff >= 2) setWon = 'a';
    else if (gamesB >= 6 && -gDiff >= 2) setWon = 'b';
    else if (gamesA === 7 || gamesB === 7) setWon = gamesA === 7 ? 'a' : 'b';

    if (setWon) {
      setHistory.push({ a: gamesA, b: gamesB });
      if (setWon === 'a') setsA++; else setsB++;
      gamesA = 0; gamesB = 0; currentSet++;
      flash(setWon === 'a' ? 'Set para Equipo A' : 'Set para Equipo B');
      if (setsA === setsToWin || setsB === setsToWin) {
        matchOver = true;
        setTimeout(() => endMatch(), 1400);
        return;
      }
    }
  }
  updateScoreboard();
}

function flash(msg) {
  const el = document.getElementById('announce');
  el.textContent = msg; el.style.display = 'block';
  setTimeout(() => { el.style.display = 'none'; }, 1400);
}

function renderStats() {
  document.getElementById('stats-grid').innerHTML = players.map((p, i) =>
    `<div class="player-col ${p.team}">
      <div class="p-name">${p.name}</div>
      ${STATS.map(s => `
        <div class="stat-cell">
          <div class="stat-key">${s.label}</div>
          <div class="stat-controls">
            <button class="btn-sm" onclick="chg(${i},'${s.key}',-1)">−</button>
            <span class="stat-num" id="sv-${i}-${s.key}">0</span>
            <button class="btn-sm plus-${p.team}" onclick="chg(${i},'${s.key}',1)">+</button>
          </div>
        </div>`).join('')}
    </div>`).join('');
}

function chg(idx, key, d) {
  players[idx].stats[key] = Math.max(0, players[idx].stats[key] + d);
  document.getElementById(`sv-${idx}-${key}`).textContent = players[idx].stats[key];
}

function teamTotal(team, key) {
  return players.filter(p => p.team === team).reduce((s, p) => s + p.stats[key], 0);
}

function endMatch() {
  const na = players[0].name + ' / ' + players[1].name;
  const nb = players[2].name + ' / ' + players[3].name;
  const winner = setsA > setsB ? `Gana ${na}` : setsB > setsA ? `Gana ${nb}` : 'Partido sin terminar';
  const sh = [...setHistory];
  if (gamesA > 0 || gamesB > 0) sh.push({ a: gamesA, b: gamesB });

  document.getElementById('res-winner').textContent = winner;
  document.getElementById('res-sets').textContent =
    `Sets: ${setsA} – ${setsB}   |   Juegos: ${sh.map(s => s.a).join('-')} / ${sh.map(s => s.b).join('-')}`;

  const tbl = document.getElementById('final-table');
  const errKeys = ['enforzado','eforzado','doble'];
  let html = `<thead><tr>
    <th>Estadística</th>
    <th style="color:#185FA5">${na.length > 18 ? 'Eq. A' : na}</th>
    <th style="color:#3B6D11">${nb.length > 18 ? 'Eq. B' : nb}</th>
  </tr></thead><tbody>`;
  STATS.forEach(s => {
    const va = teamTotal('a', s.key), vb = teamTotal('b', s.key);
    const isErr = errKeys.includes(s.key);
    const bestA = isErr ? va <= vb : va >= vb;
    const bestB = isErr ? vb <= va : vb >= va;
    html += `<tr>
      <td>${s.label}</td>
      <td class="${bestA ? 'best' : ''}" style="color:#185FA5">${va}</td>
      <td class="${bestB ? 'best' : ''}" style="color:#3B6D11">${vb}</td>
    </tr>`;
  });
  tbl.innerHTML = html + '</tbody>';
  show('scr-result');
}

function newMatch() {
  ['p1','p2','p3','p4'].forEach(id => {
    document.getElementById(id).value = '';
    clearError(id);
  });
  selectFormat(3);
  show('scr-setup');
}

function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}
