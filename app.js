/* =============================================================================
   ESTADÍSTICAS DE PÁDEL — Lógica principal
   ============================================================================= */

/* Lista de estadísticas disponibles por jugador.
   Cada entrada tiene una clave interna (key) y la etiqueta visible (label). */
const STATS = [
  { key: 'aciertos',  label: 'Aciertos' },
  { key: 'enforzado', label: 'Error no forz.' },
  { key: 'eforzado',  label: 'Error forzado' },
  { key: 'saque',     label: 'Saque directo' },
  { key: 'doble',     label: 'Doble falta' },
];

/* Secuencia oficial de puntos en tenis/pádel: 0, 15, 30, 40 */
const PTS_SEQ = [0, 15, 30, 40];

/* Claves de estadísticas que se consideran negativas (menos es mejor),
   usadas al resaltar el equipo "ganador" en la tabla de resultados. */
const ERR_KEYS = ['enforzado', 'eforzado', 'doble'];

/* Variables globales del partido en curso */
let players, ptsA, ptsB, gamesA, gamesB, setsA, setsB;
let setHistory, currentSet, matchOver, totalSets, setsToWin;
let selectedFormat = 3; // formato por defecto: mejor de 3 sets


/* =============================================================================
   SELECCIÓN DE FORMATO
   ============================================================================= */

/* Guarda el formato elegido por el usuario (3 ó 5 sets) y actualiza
   visualmente las tarjetas de selección en la pantalla de configuración. */
function selectFormat(n) {
  selectedFormat = n;
  document.getElementById('fmt-3').classList.toggle('selected', n === 3);
  document.getElementById('fmt-5').classList.toggle('selected', n === 5);
}


/* =============================================================================
   VALIDACIÓN DEL FORMULARIO
   ============================================================================= */

/* Elimina el estado de error de un campo de nombre concreto.
   Se llama automáticamente cada vez que el usuario escribe en el input. */
function clearError(id) {
  document.getElementById(id).classList.remove('error');
  document.getElementById('err-' + id).classList.remove('visible');
}

/* Recorre los cuatro campos de nombre y comprueba que ninguno esté vacío.
   Si alguno lo está, lo marca en rojo y muestra el mensaje de error.
   Devuelve true si todo es válido, false si hay algún campo vacío. */
function validateSetup() {
  let valid = true;
  ['p1', 'p2', 'p3', 'p4'].forEach(id => {
    if (!document.getElementById(id).value.trim()) {
      document.getElementById(id).classList.add('error');
      document.getElementById('err-' + id).classList.add('visible');
      valid = false;
    }
  });
  return valid;
}


/* =============================================================================
   INICIALIZACIÓN DEL PARTIDO
   ============================================================================= */

/* Devuelve un objeto con todas las estadísticas puestas a cero,
   listo para asignarse a un jugador nuevo. */
function initStats() {
  return Object.fromEntries(STATS.map(s => [s.key, 0]));
}

/* Construye dinámicamente el marcador en función del número de sets del partido.
   Ajusta el grid CSS y genera las columnas S1…Sn más la columna de punto actual. */
function buildSbGrid(numSets) {
  const cols = `1fr repeat(${numSets}, 32px) 52px`;
  ['sb-header', 'sb-row-a', 'sb-row-b'].forEach(id => {
    document.getElementById(id).style.gridTemplateColumns = cols;
  });

  let hdr = '<div></div>';
  for (let s = 1; s <= numSets; s++) {
    hdr += `<div class="sb-col-label">S${s}</div>`;
  }
  hdr += '<div class="sb-col-label">Punto</div>';
  document.getElementById('sb-header').innerHTML = hdr;

  ['a', 'b'].forEach(t => {
    const row = document.getElementById(`sb-row-${t}`);
    let html = `<div class="sb-team" id="sb-name-${t}"></div>`;
    for (let s = 1; s <= numSets; s++) {
      html += `<div class="sb-set" id="sb-s${s}-${t}">–</div>`;
    }
    html += `<div class="sb-pts ${t}" id="sb-pts-${t}">0</div>`;
    row.innerHTML = html;
  });
}

/* Valida el formulario, inicializa todos los contadores del partido a cero,
   crea los objetos de jugador con sus estadísticas vacías, construye el
   marcador según el formato elegido y navega a la pantalla de partido. */
function startMatch() {
  if (!validateSetup()) return;

  const names = ['p1', 'p2', 'p3', 'p4'].map(id =>
    document.getElementById(id).value.trim()
  );

  players = [
    { name: names[0], team: 'a', stats: initStats() },
    { name: names[1], team: 'a', stats: initStats() },
    { name: names[2], team: 'b', stats: initStats() },
    { name: names[3], team: 'b', stats: initStats() },
  ];

  ptsA = 0; ptsB = 0;
  gamesA = 0; gamesB = 0;
  setsA = 0; setsB = 0;
  setHistory = [];
  currentSet = 1;
  matchOver = false;
  totalSets = selectedFormat;
  setsToWin = selectedFormat === 3 ? 2 : 3;

  document.getElementById('format-badge').textContent = `Mejor de ${totalSets}`;
  buildSbGrid(totalSets);

  const na = `${players[0].name} / ${players[1].name}`;
  const nb = `${players[2].name} / ${players[3].name}`;
  document.getElementById('sb-name-a').textContent = na.length > 20 ? 'Eq. A' : na;
  document.getElementById('sb-name-b').textContent = nb.length > 20 ? 'Eq. B' : nb;

  renderStats();
  updateScoreboard();
  show('scr-match');
}


/* =============================================================================
   MARCADOR
   ============================================================================= */

/* Convierte los contadores internos de puntos (enteros) en las etiquetas
   oficiales del pádel: 0, 15, 30, 40, Deuce o Ventaja.
   Recibe los puntos de ambos equipos y devuelve un array [textoA, textoB]. */
function ptsLabel(a, b) {
  if (a < 3 && b < 3) return [PTS_SEQ[a].toString(), PTS_SEQ[b].toString()];
  if (a >= 3 && b >= 3) {
    if (a === b) return ['Deuce', 'Deuce'];
    return a > b ? ['Ventaja', '–'] : ['–', 'Ventaja'];
  }
  return [PTS_SEQ[Math.min(a, 3)].toString(), PTS_SEQ[Math.min(b, 3)].toString()];
}

/* Refresca toda la visualización del marcador: puntos del juego en curso
   con su color correspondiente (azul, verde, naranja para deuce/ventaja)
   y el número de juegos ganados en cada set ya disputado o en curso. */
function updateScoreboard() {
  const [la, lb] = ptsLabel(ptsA, ptsB);
  const elA = document.getElementById('sb-pts-a');
  const elB = document.getElementById('sb-pts-b');
  elA.textContent = la;
  elB.textContent = lb;

  const isDeuce = la === 'Deuce';
  const advA = la === 'Ventaja';
  const advB = lb === 'Ventaja';
  elA.className = 'sb-pts ' + (isDeuce ? 'deuce' : advA ? 'adv-a' : advB ? 'adv-a' : 'a');
  elB.className = 'sb-pts ' + (isDeuce ? 'deuce' : advB ? 'adv-b' : advA ? 'adv-b' : 'b');

  for (let s = 1; s <= totalSets; s++) {
    const sh = setHistory[s - 1];
    const ea = document.getElementById(`sb-s${s}-a`);
    const eb = document.getElementById(`sb-s${s}-b`);
    if (!ea) continue;

    if (sh) {
      /* Set ya finalizado: muestra el resultado fijo */
      ea.textContent = sh.a; ea.className = 'sb-set won';
      eb.textContent = sh.b; eb.className = 'sb-set won';
    } else if (s === currentSet) {
      /* Set en curso: muestra los juegos actuales */
      ea.textContent = gamesA; ea.className = 'sb-set current';
      eb.textContent = gamesB; eb.className = 'sb-set current';
    } else {
      /* Set todavía no empezado */
      ea.textContent = '–'; ea.className = 'sb-set';
      eb.textContent = '–'; eb.className = 'sb-set';
    }
  }
}


/* =============================================================================
   LÓGICA DE PUNTOS
   ============================================================================= */

/* Añade un punto al equipo indicado ('a' o 'b') y aplica las reglas
   oficiales de pádel/tenis:
   - Si un equipo alcanza 4 puntos con ventaja de 2, gana el juego.
   - Si un equipo llega a 6 juegos con diferencia de 2 (o 7 en tie-break), gana el set.
   - Si un equipo alcanza los sets necesarios para ganar, finaliza el partido. */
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
    if (gamesA >= 6 && gDiff >= 2)       setWon = 'a';
    else if (gamesB >= 6 && -gDiff >= 2) setWon = 'b';
    else if (gamesA === 7)               setWon = 'a';
    else if (gamesB === 7)               setWon = 'b';

    if (setWon) {
      setHistory.push({ a: gamesA, b: gamesB });
      if (setWon === 'a') setsA++; else setsB++;
      gamesA = 0; gamesB = 0;
      currentSet++;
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

/* Muestra un mensaje temporal en el banner de aviso (por ejemplo "Set para Equipo A")
   y lo oculta automáticamente tras 1,4 segundos. */
function flash(msg) {
  const el = document.getElementById('announce');
  el.textContent = msg;
  el.style.display = 'block';
  setTimeout(() => { el.style.display = 'none'; }, 1400);
}


/* =============================================================================
   ESTADÍSTICAS POR JUGADOR
   ============================================================================= */

/* Genera y renderiza las tarjetas de estadísticas de los cuatro jugadores
   dentro del grid de la pantalla de partido. Cada tarjeta incluye el nombre
   del jugador y una fila por cada estadística con botones + y −. */
function renderStats() {
  document.getElementById('stats-grid').innerHTML = players.map((p, i) => `
    <div class="player-col ${p.team}">
      <div class="p-name">${p.name}</div>
      ${STATS.map(s => `
        <div class="stat-cell">
          <div class="stat-key">${s.label}</div>
          <div class="stat-controls">
            <button class="btn-sm" onclick="chg(${i}, '${s.key}', -1)">−</button>
            <span class="stat-num" id="sv-${i}-${s.key}">0</span>
            <button class="btn-sm plus-${p.team}" onclick="chg(${i}, '${s.key}', 1)">+</button>
          </div>
        </div>`).join('')}
    </div>`).join('');
}

/* Incrementa o decrementa en 1 una estadística concreta de un jugador.
   Nunca deja el valor por debajo de 0. Actualiza el número en pantalla. */
function chg(idx, key, d) {
  players[idx].stats[key] = Math.max(0, players[idx].stats[key] + d);
  document.getElementById(`sv-${idx}-${key}`).textContent = players[idx].stats[key];
}

/* Calcula el total acumulado de una estadística para todos los jugadores
   de un equipo ('a' o 'b'). Usado al construir la tabla de resultados. */
function teamTotal(team, key) {
  return players
    .filter(p => p.team === team)
    .reduce((sum, p) => sum + p.stats[key], 0);
}


/* =============================================================================
   FIN DE PARTIDO Y RESULTADOS
   ============================================================================= */

/* Calcula el ganador, construye el resumen de sets y juegos, y genera
   una tabla comparativa con los cuatro jugadores en columnas individuales,
   resaltando en negrita al mejor de cada fila según el tipo de estadística.
   Navega a la pantalla de resultados. */
function endMatch() {
  const na = `${players[0].name} / ${players[1].name}`;
  const nb = `${players[2].name} / ${players[3].name}`;
  const winner = setsA > setsB
    ? `Gana ${na}`
    : setsB > setsA
      ? `Gana ${nb}`
      : 'Partido sin terminar';

  const sh = [...setHistory];
  if (gamesA > 0 || gamesB > 0) sh.push({ a: gamesA, b: gamesB });

  document.getElementById('res-winner').textContent = winner;
  document.getElementById('res-sets').textContent =
    `Sets: ${setsA} – ${setsB}   |   Juegos: ${sh.map(s => s.a).join('-')} / ${sh.map(s => s.b).join('-')}`;

  /* Colores por equipo para las cabeceras de jugador */
  const colors = ['#185FA5', '#185FA5', '#3B6D11', '#3B6D11'];

  /* Cabecera con nombre de cada jugador */
  let html = `
    <thead>
      <tr>
        <th>Estadística</th>
        ${players.map((p, i) => `<th style="color:${colors[i]}">${p.name}</th>`).join('')}
      </tr>
    </thead>
    <tbody>`;

  STATS.forEach(s => {
    const vals = players.map(p => p.stats[s.key]);
    const isErr = ERR_KEYS.includes(s.key);

    /* Para errores: el mejor es el valor más bajo.
       Para aciertos: el mejor es el valor más alto. */
    const best = isErr ? Math.min(...vals) : Math.max(...vals);

    html += `<tr>
      <td>${s.label}</td>
      ${vals.map((v, i) => `
        <td class="${v === best ? 'best' : ''}" style="color:${colors[i]}">${v}</td>
      `).join('')}
    </tr>`;
  });

  html += '</tbody>';
  document.getElementById('final-table').innerHTML = html;
  show('scr-result');
}


/* =============================================================================
   NAVEGACIÓN
   ============================================================================= */

/* Limpia todos los campos del formulario, restablece el formato por defecto
   (mejor de 3) y vuelve a la pantalla de configuración para un partido nuevo. */
function newMatch() {
  ['p1', 'p2', 'p3', 'p4'].forEach(id => {
    document.getElementById(id).value = '';
    clearError(id);
  });
  selectFormat(3);
  show('scr-setup');
}

/* Oculta todas las pantallas y muestra únicamente la indicada por su id.
   Es el mecanismo central de navegación entre las tres vistas de la app. */
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}
