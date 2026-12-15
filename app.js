'use strict'
/* BodyTrack — app estático (sem build, sem servidor).
   Textos/números ficam no localStorage; fotos ficam no IndexedDB do aparelho. */

const KEY = 'bodytrack:v1'
const DEFAULT_PROFILE = { name: 'BodyTrack', age: 19, heightCm: 174, startingWeightKg: 99.98, startingWaistCm: 101, dailyCalories: 2600, proteinG: 180, carbsG: 301, fatG: 75, strengthSessionsPerWeek: 4, cardioSessionsPerWeek: 2, goalWeightKg: 0, waterGoalMl: 3000, sleepGoalH: 8 }
const MEALS = ['Café da manhã', 'Almoço', 'Lanche', 'Jantar', 'Ceia']
const MEASURES = [['waist', 'Cintura'], ['abdomen', 'Abdômen'], ['hips', 'Quadril'], ['chest', 'Peito'], ['arm', 'Braço'], ['thigh', 'Coxa']]
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}
const ACT_TYPES = ['Musculação', 'Cardio', 'Outro']
const PHOTO_LABELS = ['Frente', 'Lado', 'Costas', 'Outra']

/* ---------- dados ---------- */
function load() {
  try {
    const r = JSON.parse(localStorage.getItem(KEY))
    if (r && Array.isArray(r.weights)) {
      const d = { profile: { ...DEFAULT_PROFILE, ...r.profile }, weights: r.weights, foods: r.foods || [], measures: r.measures || [], activities: r.activities || [], lvtSeen: Array.isArray(r.lvtSeen) ? r.lvtSeen : [], lvtSync: r.lvtSync !== false, water: obj(r.water), sleep: obj(r.sleep), meals: Array.isArray(r.meals) ? r.meals : [], lastBackup: typeof r.lastBackup === 'string' ? r.lastBackup : '' }
      const ids = [...d.weights, ...d.foods, ...d.measures, ...d.activities, ...d.meals].map(x => x.id || 0)
      d.nextId = Math.max(r.nextId || 1, 1 + ids.reduce((a, b) => Math.max(a, b), 0))
      return d
    }
  } catch (e) { /* sem dados ainda */ }
  return { profile: { ...DEFAULT_PROFILE }, weights: [], foods: [], measures: [], activities: [], lvtSeen: [], lvtSync: true, water: {}, sleep: {}, meals: [], lastBackup: '', nextId: 1 }
}
let data = load()
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true }
  catch (e) { alert('Não foi possível salvar os dados neste navegador. Verifique o espaço e as permissões.'); return false }
}

/* fotos (IndexedDB) */
const idb = {
  db: null,
  open() {
    if (this.db) return this.db
    this.db = new Promise((res, rej) => {
      const q = indexedDB.open('bodytrack-photos', 1)
      q.onupgradeneeded = () => q.result.createObjectStore('photos', { keyPath: 'id', autoIncrement: true })
      q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error)
    })
    return this.db
  },
  async run(mode, fn) {
    const db = await this.open()
    return new Promise((res, rej) => { const t = db.transaction('photos', mode), r = fn(t.objectStore('photos')); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error) })
  },
  all() { return this.run('readonly', s => s.getAll()) },
  put(p) { return this.run('readwrite', s => s.put(p)) },
  del(id) { return this.run('readwrite', s => s.delete(id)) },
  clear() { return this.run('readwrite', s => s.clear()) }
}

/* ---------- utilidades ---------- */
const $ = (sel, root = document) => root.querySelector(sel)
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const fmt = (n, d = 2) => Number(n).toFixed(d).replace('.', ',')
const fmt0 = n => Math.round(n).toLocaleString('pt-BR')
const fmt1 = n => (Math.round(n * 10) / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 })
const signed = (n, d = 2) => (n > 0 ? '+' : '') + fmt(n, d)
const num = v => { const s = String(v == null ? '' : v).trim().replace(',', '.'); if (s === '') return null; const n = Number(s); return isFinite(n) ? n : NaN }
const today = () => new Date().toLocaleDateString('en-CA')
const dateObj = d => new Date(d + 'T12:00:00')
const fmtDate = d => dateObj(d).toLocaleDateString('pt-BR')
const fmtShort = d => dateObj(d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace(' de ', ' ')
const addDays = (d, n) => { const x = dateObj(d); x.setDate(x.getDate() + n); return x.toLocaleDateString('en-CA') }
const weekStart = d => addDays(d, -((dateObj(d).getDay() + 6) % 7))
const asc = (a, b) => a.date.localeCompare(b.date) || a.id - b.id
const desc = (a, b) => b.date.localeCompare(a.date) || b.id - a.id
const weightsDesc = () => [...data.weights].sort(desc)
const nextId = () => data.nextId++

const P = {
  scale: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10a5 5 0 0 1 8 0"/><path d="m12 10 2-2"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  activity: '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
  apple: '<path d="M12 20.94c1.5 0 2.75 1.06 4 1.06 3 0 6-8 6-12.22A4.91 4.91 0 0 0 17 5c-2.22 0-4 1.44-5 2-1-.56-2.78-2-5-2a4.9 4.9 0 0 0-5 4.78C2 14 5 22 8 22c1.25 0 2.5-1.06 4-1.06Z"/><path d="M10 2c1 .5 2 2 2 5"/>',
  utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  trend: '<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>',
  dash: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  clip: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4M12 16h4M8 11h.01M8 16h.01"/>',
  settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  pencil: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  trash: '<path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  down: '<path d="M7 7l10 10M17 7v10H7"/>',
  up: '<path d="M7 17 17 7M7 7h10v10"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'
}
const icon = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`

/* ---------- estado de tela ---------- */
const state = {
  section: 'dashboard', settings: false, menu: false, tab: 'peso', foodDate: today(), mKey: 'waist', reportDays: 30,
  editing: {}, dismissed: {}, picking: false, picked: [], backupMsg: '', photos: null, photoUrls: {}, modal: null
}
const charts = {}
const NAV = [
  { id: 'dashboard', label: 'Dashboard', short: 'Início', icon: 'dash' },
  { id: 'food', label: 'Alimentação', short: 'Alimentação', icon: 'apple' },
  { id: 'progress', label: 'Evolução', short: 'Evolução', icon: 'trend' },
  { id: 'activities', label: 'Atividades', short: 'Atividades', icon: 'activity' },
  { id: 'reports', label: 'Relatórios', short: 'Relatórios', icon: 'clip' }
]
const TITLES = { dashboard: 'Dashboard', food: 'Alimentação', progress: 'Evolução', activities: 'Atividades', reports: 'Relatórios' }

/* ---------- gráficos (SVG feito à mão) ---------- */
function chartBox(id, cfg, h) {
  charts[id] = cfg
  return `<div class="chart-wrap" data-chart="${id}" ${h ? `style="height:${h}px"` : ''}></div><div class="chart-readout">${cfg.type === 'line' ? 'Toque em um ponto para ver o valor' : 'Toque em uma barra para ver o dia'}</div>`
}
const emptyChart = (t, s) => `<div class="empty-chart"><span>${t}</span><small>${s}</small></div>`
function drawCharts() {
  document.querySelectorAll('[data-chart]').forEach(box => {
    const cfg = charts[box.dataset.chart]; if (!cfg) return
    const W = box.clientWidth || 600, H = box.clientHeight || 230
    const L = 40, R = 14, T = 12, B = 26, iw = W - L - R, ih = H - T - B
    const pts = cfg.points, n = pts.length
    let lo, hi
    if (cfg.type === 'line') { const vs = pts.map(p => p.v); if (cfg.goal) vs.push(cfg.goal); lo = Math.min(...vs) - 2; hi = Math.max(...vs) + 2 }
    else { lo = 0; hi = Math.max(cfg.goal || 0, ...pts.map(p => p.v), 1) * 1.1 }
    const y = v => T + ih - ((v - lo) / (hi - lo)) * ih
    const x = i => n === 1 ? L + iw / 2 : L + (iw * i) / (n - 1)
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(cfg.label)}">`
    const dec = (hi - lo) / 3 < 1 ? 1 : 0
    for (let k = 0; k <= 3; k++) {
      const v = lo + ((hi - lo) * k) / 3, yy = y(v)
      s += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="#29312b" stroke-dasharray="3 5"/><text x="${L - 8}" y="${yy + 4}" text-anchor="end" fill="#8c978d" font-size="11">${dec ? fmt1(v) : fmt0(v)}</text>`
    }
    if (cfg.type === 'line') {
      const step = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 62))))
      pts.forEach((p, i) => { if (i % step === 0) s += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" fill="#8c978d" font-size="11">${esc(p.x)}</text>` })
      if (cfg.goal) s += `<line x1="${L}" x2="${W - R}" y1="${y(cfg.goal)}" y2="${y(cfg.goal)}" stroke="#e8c46a" stroke-width="1.5" stroke-dasharray="6 4"/>`
      if (n > 1) s += `<polyline fill="none" stroke="#b7ed65" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="${pts.map((p, i) => `${x(i)},${y(p.v)}`).join(' ')}"/>`
      pts.forEach((p, i) => { s += `<circle cx="${x(i)}" cy="${y(p.v)}" r="4" fill="#b7ed65" stroke="#172018" stroke-width="2"/><circle data-pt="${i}" data-c="${box.dataset.chart}" cx="${x(i)}" cy="${y(p.v)}" r="16" fill="transparent"/>` })
    } else {
      const slot = iw / n, bw = Math.max(2, Math.min(22, slot * 0.7)), step = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 56))))
      pts.forEach((p, i) => {
        const cx = L + slot * i + slot / 2, top = y(p.v), over = cfg.goal && p.v > cfg.goal * 1.05
        if (p.v > 0) s += `<rect x="${cx - bw / 2}" y="${top}" width="${bw}" height="${T + ih - top}" rx="2" fill="${over ? '#e8c46a' : '#b7ed65'}"/>`
        s += `<rect data-pt="${i}" data-c="${box.dataset.chart}" x="${cx - slot / 2}" y="${T}" width="${slot}" height="${ih}" fill="transparent"/>`
        if (i % step === 0) s += `<text x="${cx}" y="${H - 6}" text-anchor="middle" fill="#8c978d" font-size="11">${esc(p.x)}</text>`
      })
      if (cfg.goal) s += `<line x1="${L}" x2="${W - R}" y1="${y(cfg.goal)}" y2="${y(cfg.goal)}" stroke="#e8c46a" stroke-width="1.5" stroke-dasharray="6 4"/>`
    }
    box.innerHTML = s + '</svg>'
  })
}

/* ---------- componentes ---------- */
function metric(label, value, unit, ic, detail) {
  return `<div class="metric-card"><div class="metric-top"><span>${label}</span><span class="metric-icon">${icon(ic, 17)}</span></div><div class="metric-value">${value}<small>${unit || ''}</small></div>${detail ? `<div class="metric-detail">${detail}</div>` : ''}</div>`
}
function bar(label, value, goal, unit, opts = {}) {
  const pct = goal > 0 ? (value / goal) * 100 : 0, over = pct > 105 && !opts.noOver
  return `<div class="bar-row"><div class="bar-top"><span>${label}</span><strong>${fmt0(value)} <em>/ ${fmt0(goal)} ${unit}</em></strong></div><div class="bar ${over ? 'over' : ''}"><i style="width:${Math.min(100, pct)}%"></i></div></div>`
}
const rowActions = (kind, id) => `<div class="entry-actions"><button class="icon-btn" data-action="edit" data-kind="${kind}" data-id="${id}" aria-label="Editar">${icon('pencil', 16)}</button><button class="icon-btn danger" data-action="del" data-kind="${kind}" data-id="${id}" aria-label="Excluir">${icon('trash', 16)}</button></div>`
const heading = (eyebrow, title, sub, btn = '') => `<div class="page-heading"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p>${sub}</p></div>${btn}</div>`
const cancelBtn = kind => `<button class="icon-btn" data-action="cancel-edit" data-kind="${kind}" aria-label="Cancelar edição">${icon('x', 17)}</button>`
const editOf = (kind, list) => state.editing[kind] != null ? list.find(x => x.id === state.editing[kind]) : null

function foodTotals(date) {
  const t = { kcal: 0, p: 0, c: 0, g: 0, n: 0 }
  for (const f of data.foods) if (f.date === date) { t.kcal += f.kcal; t.p += f.p; t.c += f.c; t.g += f.g; t.n++ }
  return t
}
function weekCounts(date) {
  const a = weekStart(date), b = addDays(a, 6), r = { strength: 0, cardio: 0, other: 0, minutes: 0 }
  for (const x of data.activities) if (x.date >= a && x.date <= b) { r[x.type === 'Musculação' ? 'strength' : x.type === 'Cardio' ? 'cardio' : 'other']++; r.minutes += x.minutes || 0 }
  return r
}

/* ---------- extras: média, água, sono, lembretes ---------- */
function avgWeight(from, to) {
  const l = data.weights.filter(w => w.date >= from && w.date <= to)
  return l.length ? l.reduce((a, w) => a + w.weightKg, 0) / l.length : null
}
function weightTrend() {
  const t = today(), cur = avgWeight(addDays(t, -6), t), prev = avgWeight(addDays(t, -13), addDays(t, -7))
  return { cur, prev, diff: cur != null && prev != null ? cur - prev : null }
}
const waterOf = d => Number(data.water[d]) || 0
const sleepAvg = (days, end = today()) => { const v = []; for (let i = 0; i < days; i++) { const s = data.sleep[addDays(end, -i)]; if (s) v.push(s.h) } return v.length ? { avg: v.reduce((a, b) => a + b, 0) / v.length, n: v.length } : null }
function goalMetric() {
  const g = data.profile.goalWeightKg, last = weightsDesc()[0]
  if (!(g > 0)) return metric('Meta de peso', '—', '', 'target', 'Defina em Configurações')
  if (!last) return metric('Meta de peso', fmt(g), 'kg', 'target', 'Registre seu peso para acompanhar')
  const left = last.weightKg - g, start = data.profile.startingWeightKg, done = start !== g ? Math.max(0, Math.min(100, (start - last.weightKg) / (start - g) * 100)) : 100
  return metric('Meta de peso', fmt(g), 'kg', 'target', Math.abs(left) < 0.05 ? 'Meta atingida!' : `Faltam ${fmt1(Math.abs(left))} kg ${left > 0 ? 'para baixo' : 'para subir'} · ${fmt0(done)}% do caminho`)
}
function reminders() {
  const out = [], t = today(), last = weightsDesc()[0]
  if (data.weights.length && last && (dateObj(t) - dateObj(last.date)) / 864e5 >= 3 && !state.dismissed.weight) out.push(['weight', `Faz ${Math.round((dateObj(t) - dateObj(last.date)) / 864e5)} dias que você não registra o peso.`, 'progress'])
  if (new Date().getHours() >= 14 && !data.foods.some(f => f.date === t) && data.foods.length && !state.dismissed.food) out.push(['food', 'Você ainda não registrou nenhuma refeição hoje.', 'food'])
  const has = data.weights.length + data.foods.length + data.measures.length + data.activities.length > 0
  const days = data.lastBackup ? (Date.now() - Date.parse(data.lastBackup)) / 864e5 : (has ? 99 : 0)
  if (days >= 7 && !state.dismissed.backup) out.push(['backup', data.lastBackup ? `Seu último backup foi há ${Math.floor(days)} dias.` : 'Você ainda não fez backup dos seus dados.', 'settings'])
  return out.length ? `<div class="reminders">${out.map(([k, m, to]) => `<div class="reminder"><span>🔔 ${esc(m)}</span><div><button class="text-btn" data-action="remind-go" data-id="${to}">Abrir</button><button class="text-btn" data-action="remind-hide" data-id="${k}">Depois</button></div></div>`).join('')}</div>` : ''
}
function waterPanel(date) {
  const ml = waterOf(date), goal = data.profile.waterGoalMl
  return `<section class="panel"><div class="panel-heading"><div><h2>Água</h2><p>${fmt0(ml)} ml de ${fmt0(goal)} ml</p></div></div>${bar('Água', ml, goal, 'ml', { noOver: true })}<div class="chip-row"><button class="secondary-btn" data-action="water" data-ml="-250">−250</button><button class="secondary-btn" data-action="water" data-ml="250">+250 ml</button><button class="secondary-btn" data-action="water" data-ml="500">+500 ml</button><button class="secondary-btn" data-action="water" data-ml="1000">+1 L</button></div></section>`
}
function sleepPanel() {
  const t = today(), cur = data.sleep[t], av = sleepAvg(7), g = data.profile.sleepGoalH
  const rows = Object.keys(data.sleep).sort().reverse().slice(0, 7)
  return `<section class="panel" id="form-sleep"><div class="panel-heading"><div><h2>Sono e cansaço</h2><p>${av ? `Média de 7 dias: ${fmt1(av.avg)} h (meta ${fmt1(g)} h)` : 'Registre as horas dormidas na noite passada.'}</p></div></div>
  <form data-form="sleep" class="form-grid" novalidate><label>Horas dormidas<input name="h" type="text" inputmode="decimal" placeholder="Ex.: 7,5" value="${cur ? esc(String(cur.h).replace('.', ',')) : ''}"/></label><label>Disposição hoje<select name="q">${[['0', '—'], ['1', '1 · péssima'], ['2', '2 · baixa'], ['3', '3 · normal'], ['4', '4 · boa'], ['5', '5 · ótima']].map(([v, l]) => `<option value="${v}" ${cur && String(cur.q) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label><p class="form-error full" hidden></p><button class="primary-btn full">${cur ? 'Atualizar hoje' : 'Salvar hoje'}</button></form>
  ${rows.length ? `<div class="entry-list" style="margin-top:12px">${rows.map(d => `<div class="entry-row"><div class="entry-date"><strong>${fmt1(data.sleep[d].h)} h${data.sleep[d].q ? ' · disposição ' + data.sleep[d].q + '/5' : ''}</strong><span>${esc(fmtDate(d))}</span></div><div class="entry-actions"><button class="icon-btn danger" data-action="del-sleep" data-date="${d}" aria-label="Excluir">${icon('trash', 16)}</button></div></div>`).join('')}</div>` : ''}</section>`
}
function lvtVolume(start, end) {
  const logs = lvtLogs(); if (!logs) return null
  let vol = 0, n = 0
  for (const l of logs) { const d = new Date(l.date); if (isNaN(d)) continue; const ds = d.toLocaleDateString('en-CA'); if (ds < start || ds > end) continue; n++; for (const r of l.rows || []) vol += (+r.kg || 0) * (+r.reps || 0) }
  return { vol, n }
}
function measureDelta(key, label) {
  const l = [...data.measures].filter(m => m[key] != null).sort(asc)
  if (l.length < 2) return ''
  const a = l[0], b = l[l.length - 1], d = b[key] - a[key]
  return `<p class="muted small" style="margin:-6px 4px 14px">${label}: ${fmt1(a[key])} → ${fmt1(b[key])} cm (${signed(d, 1)} cm desde ${esc(fmtDate(a.date))})</p>`
}
function foodExtras(date) {
  const cnt = new Map()
  for (const f of [...data.foods].sort(asc)) { const k = f.name.toLowerCase(), e = cnt.get(k) || { n: 0 }; cnt.set(k, { n: e.n + 1, f }) }
  const top = [...cnt.values()].sort((a, b) => b.n - a.n).slice(0, 8).filter(x => x.n >= 2)
  const favs = data.meals
  return `${top.length ? `<section class="panel"><div class="panel-heading"><div><h2>Mais usados</h2><p>Toque para adicionar ao dia</p></div></div><div class="chip-row">${top.map(x => `<button class="chip" data-action="quick-food" data-name="${esc(x.f.name)}">+ ${esc(x.f.name)}</button>`).join('')}</div></section>` : ''}
  <section class="panel"><div class="panel-heading"><div><h2>Refeições favoritas</h2><p>Salve uma refeição pronta e lance com 1 toque</p></div></div>${favs.length ? `<div class="entry-list">${favs.map(m => `<div class="entry-row"><div class="entry-date"><strong>${esc(m.name)}</strong><span>${m.items.length} itens · ${fmt0(m.items.reduce((a, i) => a + i.kcal, 0))} kcal</span></div><div class="entry-actions"><button class="secondary-btn" data-action="fav-add" data-id="${m.id}">Adicionar</button><button class="icon-btn danger" data-action="fav-del" data-id="${m.id}" aria-label="Excluir">${icon('trash', 16)}</button></div></div>`).join('')}</div>` : '<p class="muted small">Nenhuma ainda. Use o botão "Salvar como favorita" em uma refeição do dia.</p>'}</section>`
}

/* ---------- páginas ---------- */
function dashboardPage() {
  const p = data.profile, w = weightsDesc(), latest = w[0], prev = w[1]
  const diff = latest && prev ? latest.weightKg - prev.weightKg : null
  const dateChip = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })
  const t = foodTotals(today()), left = p.dailyCalories - t.kcal, wk = weekCounts(today())
  const ms = [...data.measures].filter(m => m.waist != null).sort(desc)[0]
  const pts = [...data.weights].sort(asc).map(e => ({ x: fmtShort(e.date), v: e.weightKg, tip: `${fmtDate(e.date)} — ${fmt(e.weightKg)} kg` }))
  const food = t.n > 0, tr = weightTrend()
  return `${reminders()}<div class="welcome-row"><div><div class="eyebrow">VISÃO GERAL</div><h1>Seu progresso, <span>em foco.</span></h1><p>Um passo de cada vez. Acompanhe seus indicadores.</p></div><div class="date-chip">${esc(dateChip)}</div></div>
  <div class="section-label">INDICADORES PRINCIPAIS</div><div class="metrics-grid">
  ${metric(latest ? 'Peso atual' : 'Peso inicial', fmt(latest ? latest.weightKg : p.startingWeightKg), 'kg', 'scale', latest ? 'Último registro' : 'Ainda não há pesagens registradas')}
  ${metric('Média de 7 dias', tr.cur == null ? '—' : fmt(tr.cur), tr.cur == null ? '' : 'kg', 'scale', tr.diff == null ? 'Compara com a semana anterior' : `${signed(tr.diff)} kg vs. semana anterior`)}
  ${goalMetric()}
  ${metric('Água hoje', fmt0(waterOf(today())), 'ml', 'apple', 'Meta: ' + fmt0(data.profile.waterGoalMl) + ' ml')}
  ${metric('Meta calórica', p.dailyCalories.toLocaleString('pt-BR'), 'kcal', 'flame', 'Objetivo diário')}
  ${metric('Variação entre registros', diff === null ? '—' : signed(diff), diff === null ? '' : 'kg', diff !== null && diff < 0 ? 'down' : 'up', 'Comparação com registro anterior')}
  ${metric(ms ? 'Cintura atual' : 'Cintura inicial', ms ? fmt1(ms.waist) : esc(p.startingWaistCm), 'cm', 'target', ms ? 'Medida de ' + fmtDate(ms.date) : 'Medida de referência')}
  ${metric('Calorias consumidas', food ? fmt0(t.kcal) : '—', 'kcal', 'flame', food ? 'Hoje' : 'Nada registrado hoje')}
  ${metric('Calorias restantes', food ? fmt0(Math.abs(left)) : '—', 'kcal', 'target', food ? (left >= 0 ? 'Para bater a meta de hoje' : 'Acima da meta de hoje') : 'Disponível após registrar refeições')}
  ${metric('Proteínas consumidas', food ? fmt0(t.p) : '—', 'g', 'activity', 'Meta: ' + esc(p.proteinG) + ' g')}
  ${metric('Carboidratos consumidos', food ? fmt0(t.c) : '—', 'g', 'apple', 'Meta: ' + esc(p.carbsG) + ' g')}
  ${metric('Gorduras consumidas', food ? fmt0(t.g) : '—', 'g', 'utensils', 'Meta: ' + esc(p.fatG) + ' g')}
  </div>
  <div class="dashboard-grid"><section class="panel chart-panel"><div class="panel-heading"><div><h2>Evolução do peso</h2><p>Histórico registrado no aplicativo</p></div><button class="text-btn" data-action="nav" data-id="progress">Ver histórico ${icon('trend', 15)}</button></div>${pts.length ? chartBox('c-dash', { type: 'line', goal: data.profile.goalWeightKg || 0, points: pts, label: 'Gráfico de evolução do peso' }) : emptyChart('Seu gráfico aparecerá aqui', 'Adicione seu primeiro registro de peso para acompanhar a evolução.')}</section>
  <section class="panel goals-panel"><div class="panel-heading"><div><h2>Hoje</h2><p>Consumo versus metas diárias</p></div><button class="text-btn" data-action="nav" data-id="food">Registrar ${icon('right', 15)}</button></div><div class="bars">${bar('Calorias', t.kcal, p.dailyCalories, 'kcal')}${bar('Proteínas', t.p, p.proteinG, 'g', { noOver: true })}${bar('Carboidratos', t.c, p.carbsG, 'g')}${bar('Gorduras', t.g, p.fatG, 'g')}</div></section></div>
  <div class="bottom-grid"><section class="panel compact-panel"><div class="panel-heading"><div><h2>Atividades da semana</h2><p>Feito / planejado</p></div><button class="text-btn" data-action="nav" data-id="activities">Registrar ${icon('right', 15)}</button></div><div class="activity-summary"><div><span class="activity-number">${wk.strength}/${esc(p.strengthSessionsPerWeek)}</span><span>Musculação</span></div><div><span class="activity-number">${wk.cardio}/${esc(p.cardioSessionsPerWeek)}</span><span>Cardio</span></div></div><p class="muted small">${wk.minutes ? fmt0(wk.minutes) + ' min de treino nesta semana.' : 'Nenhuma sessão registrada nesta semana.'}</p></section>
  <section class="panel compact-panel"><div class="panel-heading"><div><h2>Última medida</h2><p>Cintura</p></div><button class="text-btn" data-action="goto-measures">Medir ${icon('right', 15)}</button></div><div class="big-measure">${ms ? fmt1(ms.waist) : esc(p.startingWaistCm)}<small> cm</small></div><p class="muted small">${ms ? 'Registrada em ' + fmtDate(ms.date) + (p.startingWaistCm ? ` · ${signed(ms.waist - p.startingWaistCm, 1)} cm desde o início` : '') : 'Referência inicial do perfil. Registre novas medidas na aba Evolução.'}</p></section></div>
  <div class="disclaimer"><span class="status-dot"></span> Seus dados ficam salvos só neste aparelho e funcionam offline. <button data-action="settings">Editar metas</button></div>`
}

const subtabs = () => `<div class="subtabs">${[['peso', 'Peso'], ['medidas', 'Medidas'], ['fotos', 'Fotos']].map(([k, l]) => `<button class="${state.tab === k ? 'on' : ''}" data-action="tab" data-id="${k}">${l}</button>`).join('')}</div>`

function weightTab() {
  const list = weightsDesc(), ed = editOf('weight', data.weights)
  const pts = [...list].reverse().map(e => ({ x: fmtShort(e.date), v: e.weightKg, tip: `${fmtDate(e.date)} — ${fmt(e.weightKg)} kg` }))
  return `<section class="panel"><div class="panel-heading"><div><h2>Histórico de peso</h2><p>Visualização dos registros salvos</p></div><span class="tiny-tag">${list.length} registros</span></div>${pts.length ? chartBox('c-weight', { type: 'line', goal: data.profile.goalWeightKg || 0, points: pts, label: 'Gráfico de evolução do peso' }) : emptyChart('Seu gráfico aparecerá aqui', 'Adicione seu primeiro registro de peso para acompanhar a evolução.')}</section>
  <div class="two-col"><section class="panel" id="form-weight"><div class="panel-heading"><div><h2>${ed ? 'Editar registro' : 'Adicionar peso'}</h2><p>Os dados ficam armazenados no dispositivo.</p></div>${ed ? cancelBtn('weight') : ''}</div>
  <form data-form="weight" class="form-grid" novalidate><label>Peso (kg)<input name="weight" required type="text" inputmode="decimal" placeholder="Ex.: 98,50" value="${ed ? esc(String(ed.weightKg).replace('.', ',')) : ''}"/></label><label>Data<input name="date" required type="date" max="${today()}" value="${ed ? esc(ed.date) : today()}"/></label><label class="full">Observação <span class="muted">(opcional)</span><textarea name="note" rows="3" maxlength="300" placeholder="Como foi sua semana?">${ed ? esc(ed.note) : ''}</textarea></label><p class="form-error full" hidden></p><button class="primary-btn full">${ed ? 'Salvar alterações' : 'Salvar registro'}</button></form></section>
  <section class="panel"><div class="panel-heading"><div><h2>Registros</h2><p>Mais recentes primeiro</p></div></div>${list.length === 0 ? '<div class="empty-state">Nenhum peso registrado ainda.</div>' : `<div class="entry-list">${list.map(e => `<div class="entry-row"><div class="entry-date"><strong>${fmt(e.weightKg)} kg</strong><span>${esc(fmtDate(e.date))}</span>${e.note ? `<small>${esc(e.note)}</small>` : ''}</div>${rowActions('weight', e.id)}</div>`).join('')}</div>`}</section></div>`
}

function measuresTab() {
  const list = [...data.measures].sort(desc), ed = editOf('measure', data.measures)
  const key = state.mKey, label = MEASURES.find(m => m[0] === key)[1]
  const pts = [...data.measures].filter(m => m[key] != null).sort(asc).map(m => ({ x: fmtShort(m.date), v: m[key], tip: `${fmtDate(m.date)} — ${label}: ${fmt1(m[key])} cm` }))
  return `<section class="panel"><div class="panel-heading"><div><h2>Evolução das medidas</h2><p>Escolha qual medida acompanhar</p></div><select id="measure-key" class="mini-select" aria-label="Medida">${MEASURES.map(([k, l]) => `<option value="${k}" ${k === key ? 'selected' : ''}>${l}</option>`).join('')}</select></div>${pts.length ? chartBox('c-measure', { type: 'line', points: pts, label: 'Gráfico de ' + label }) : emptyChart('Sem registros de ' + label.toLowerCase(), 'Adicione uma medição para ver o gráfico.')}</section>
  ${measureDelta(key, label)}
  <div class="two-col"><section class="panel" id="form-measure"><div class="panel-heading"><div><h2>${ed ? 'Editar medidas' : 'Adicionar medidas'}</h2><p>Em centímetros. Preencha só o que medir.</p></div>${ed ? cancelBtn('measure') : ''}</div>
  <form data-form="measure" class="form-grid" novalidate><label class="full">Data<input name="date" required type="date" max="${today()}" value="${ed ? esc(ed.date) : today()}"/></label>${MEASURES.map(([k, l]) => `<label>${l} (cm)<input name="${k}" type="text" inputmode="decimal" value="${ed && ed[k] != null ? esc(String(ed[k]).replace('.', ',')) : ''}"/></label>`).join('')}<p class="form-error full" hidden></p><button class="primary-btn full">${ed ? 'Salvar alterações' : 'Salvar medidas'}</button></form></section>
  <section class="panel"><div class="panel-heading"><div><h2>Registros</h2><p>Mais recentes primeiro</p></div></div>${list.length === 0 ? '<div class="empty-state">Nenhuma medida registrada ainda.</div>' : `<div class="entry-list">${list.map(m => `<div class="entry-row"><div class="entry-date"><strong>${esc(fmtDate(m.date))}</strong><span>${MEASURES.filter(([k]) => m[k] != null).map(([k, l]) => `${l} ${fmt1(m[k])}`).join(' · ')}</span></div>${rowActions('measure', m.id)}</div>`).join('')}</div>`}</section></div>`
}

function photosTab() {
  if (state.photos === null) { loadPhotos(); return '<section class="panel"><div class="empty-state">Carregando fotos...</div></section>' }
  const list = [...state.photos].sort(desc)
  return `<section class="panel" id="form-photo"><div class="panel-heading"><div><h2>Fotos de progresso</h2><p>As fotos ficam só neste aparelho (reduzidas para economizar espaço).</p></div></div>
  <form data-form="photo" class="form-grid" novalidate><label>Data<input name="date" type="date" max="${today()}" value="${today()}"/></label><label>Posição<select name="label">${PHOTO_LABELS.map(l => `<option>${l}</option>`).join('')}</select></label><p class="form-error full" hidden></p>
  <button type="button" class="primary-btn full" data-action="pick-photo">${icon('camera', 17)} Tirar ou escolher foto</button><input type="file" id="photo-file" accept="image/*" hidden/></form></section>
  <section class="panel"><div class="panel-heading"><div><h2>Galeria</h2><p>${list.length} foto${list.length === 1 ? '' : 's'}</p></div>${list.length >= 2 ? `<div class="chip-row"><button class="secondary-btn" data-action="compare">Primeira e última</button><button class="secondary-btn" data-action="pick-compare">${state.picking ? 'Cancelar escolha' : 'Escolher duas'}</button></div>` : ''}</div>
  ${list.length ? `<div class="photo-grid">${list.map(f => `<button class="photo-item ${state.picked.includes(f.id) ? 'picked' : ''}" data-action="open-photo" data-id="${f.id}"><img src="${state.photoUrls[f.id] || ''}" alt="Foto ${esc(f.label)} de ${esc(fmtDate(f.date))}" loading="lazy"/><span>${esc(fmtShort(f.date))} · ${esc(f.label)}</span></button>`).join('')}</div>` : '<div class="empty-state">Nenhuma foto ainda.</div>'}</section>`
}
async function loadPhotos() {
  try {
    const all = await idb.all()
    Object.values(state.photoUrls).forEach(u => URL.revokeObjectURL(u)); state.photoUrls = {}
    state.photos = all.map(p => { state.photoUrls[p.id] = URL.createObjectURL(p.blob); return { id: p.id, date: p.date, label: p.label } })
  } catch (e) { state.photos = [] }
  if (state.section === 'progress' && state.tab === 'fotos') render()
}
async function shrinkImage(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(file))
  const k = Math.min(1, 1080 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
  return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('falha')), 'image/jpeg', 0.82))
}

function progressPage() {
  const btn = state.tab === 'peso' ? `<button class="primary-btn" data-action="new-entry" data-kind="weight">${icon('plus', 17)} Novo registro</button>` : ''
  return `<div class="page-stack">${heading('ACOMPANHAMENTO', 'Evolução', 'Peso, medidas corporais e fotos ao longo do tempo.', btn)}${subtabs()}${state.tab === 'peso' ? weightTab() : state.tab === 'medidas' ? measuresTab() : photosTab()}</div>`
}

function foodPage() {
  const p = data.profile, date = state.foodDate, items = data.foods.filter(f => f.date === date), t = foodTotals(date), ed = editOf('food', data.foods)
  const names = new Map(); for (const f of [...data.foods].sort(asc)) names.set(f.name.toLowerCase(), f)
  const isToday = date === today(), left = p.dailyCalories - t.kcal
  const meal = ed ? ed.meal : (state.lastMeal || MEALS[0])
  return `<div class="page-stack">${heading('DIÁRIO ALIMENTAR', 'Alimentação', 'Registre o que comeu. Os valores nutricionais são os que você informar.')}
  <section class="panel"><div class="day-nav"><button class="icon-btn" data-action="food-day" data-delta="-1" aria-label="Dia anterior">${icon('left', 17)}</button><div class="day-center"><input type="date" id="food-date" value="${esc(date)}" aria-label="Data"/><span>${isToday ? 'Hoje' : dateObj(date).toLocaleDateString('pt-BR', { weekday: 'long' })}</span></div><button class="icon-btn" data-action="food-day" data-delta="1" aria-label="Próximo dia">${icon('right', 17)}</button></div>
  <div class="bars">${bar('Calorias', t.kcal, p.dailyCalories, 'kcal')}${bar('Proteínas', t.p, p.proteinG, 'g', { noOver: true })}${bar('Carboidratos', t.c, p.carbsG, 'g')}${bar('Gorduras', t.g, p.fatG, 'g')}</div>
  <p class="muted small" style="margin-top:12px">${t.n ? (left >= 0 ? `Restam ${fmt0(left)} kcal para a meta.` : `${fmt0(-left)} kcal acima da meta.`) : 'Nada registrado neste dia.'}</p></section>
  ${waterPanel(date)}
  ${foodExtras(date)}
  <div class="two-col"><section class="panel" id="form-food"><div class="panel-heading"><div><h2>${ed ? 'Editar alimento' : 'Adicionar alimento'}</h2><p>Se deixar as calorias em branco, calculo pelos macros (4/4/9).</p></div>${ed ? cancelBtn('food') : ''}</div>
  <form data-form="food" class="form-grid" novalidate><label>Refeição<select name="meal">${MEALS.map(m => `<option ${m === meal ? 'selected' : ''}>${m}</option>`).join('')}</select></label><label>Alimento<input name="name" required list="food-names" autocomplete="off" placeholder="Ex.: Arroz 150 g" value="${ed ? esc(ed.name) : ''}"/></label>
  <datalist id="food-names">${[...names.values()].map(f => `<option value="${esc(f.name)}"></option>`).join('')}</datalist>
  <label>Calorias (kcal)<input name="kcal" type="text" inputmode="decimal" value="${ed ? esc(String(ed.kcal)) : ''}"/></label><label>Proteínas (g)<input name="p" type="text" inputmode="decimal" value="${ed ? esc(String(ed.p)) : ''}"/></label><label>Carboidratos (g)<input name="c" type="text" inputmode="decimal" value="${ed ? esc(String(ed.c)) : ''}"/></label><label>Gorduras (g)<input name="g" type="text" inputmode="decimal" value="${ed ? esc(String(ed.g)) : ''}"/></label>
  <p class="form-error full" hidden></p><button class="primary-btn full">${ed ? 'Salvar alterações' : 'Adicionar ao dia'}</button></form><p class="backup-hint">Dica: alimentos já registrados aparecem como sugestão e preenchem os valores sozinhos.</p></section>
  <section class="panel"><div class="panel-heading"><div><h2>Refeições do dia</h2><p>${t.n} ${t.n === 1 ? 'item' : 'itens'} · ${fmt0(t.kcal)} kcal</p></div><button class="secondary-btn" data-action="copy-day">${icon('copy', 15)} Copiar dia anterior</button></div>
  ${items.length === 0 ? '<div class="empty-state">Nenhum alimento neste dia.</div>' : MEALS.map(m => { const li = items.filter(f => f.meal === m); if (!li.length) return ''; const s = li.reduce((a, f) => a + f.kcal, 0)
    return `<div class="meal-block"><div class="meal-head"><strong>${m}</strong><span>${fmt0(s)} kcal · <button class="text-btn" data-action="fav-save" data-meal="${m}">⭐ Salvar como favorita</button></span></div>${li.map(f => `<div class="entry-row"><div class="entry-date"><strong class="food-name">${esc(f.name)}</strong><span>${fmt0(f.kcal)} kcal · P ${fmt1(f.p)} · C ${fmt1(f.c)} · G ${fmt1(f.g)}</span></div>${rowActions('food', f.id)}</div>`).join('')}</div>` }).join('')}</section></div></div>`
}

function activitiesPage() {
  const p = data.profile, wk = weekCounts(today()), ed = editOf('activity', data.activities)
  const list = [...data.activities].sort(desc).slice(0, 60)
  const a = weekStart(today())
  return `<div class="page-stack">${heading('TREINOS', 'Atividades', 'Registre musculação, cardio e outras atividades.')}
  ${sleepPanel()}
  <section class="panel"><div class="panel-heading"><div><h2>Semana atual</h2><p>${esc(fmtShort(a))} a ${esc(fmtShort(addDays(a, 6)))}</p></div><span class="tiny-tag">${fmt0(wk.minutes)} min</span></div><div class="bars">${bar('Musculação', wk.strength, p.strengthSessionsPerWeek, 'sessões', { noOver: true })}${bar('Cardio', wk.cardio, p.cardioSessionsPerWeek, 'sessões', { noOver: true })}</div></section>
  <div class="two-col"><section class="panel" id="form-activity"><div class="panel-heading"><div><h2>${ed ? 'Editar atividade' : 'Registrar atividade'}</h2><p>Só tipo e data são obrigatórios.</p></div>${ed ? cancelBtn('activity') : ''}</div>
  <form data-form="activity" class="form-grid" novalidate><label>Tipo<select name="type">${ACT_TYPES.map(t => `<option ${ed && ed.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>Data<input name="date" type="date" max="${today()}" required value="${ed ? esc(ed.date) : today()}"/></label><label class="full">Treino / descrição<input name="title" maxlength="80" placeholder="Ex.: Peito e tríceps, Corrida leve" value="${ed ? esc(ed.title) : ''}"/></label>
  <label>Duração (min)<input name="minutes" type="text" inputmode="numeric" value="${ed && ed.minutes != null ? ed.minutes : ''}"/></label><label>Calorias (opcional)<input name="kcal" type="text" inputmode="numeric" value="${ed && ed.kcal != null ? ed.kcal : ''}"/></label><label>Distância km (opcional)<input name="km" type="text" inputmode="decimal" value="${ed && ed.km != null ? esc(String(ed.km).replace('.', ',')) : ''}"/></label><label class="full">Observação <span class="muted">(opcional)</span><textarea name="note" rows="2" maxlength="300">${ed ? esc(ed.note) : ''}</textarea></label>
  <p class="form-error full" hidden></p><button class="primary-btn full">${ed ? 'Salvar alterações' : 'Salvar atividade'}</button></form></section>
  <section class="panel"><div class="panel-heading"><div><h2>Histórico</h2><p>Mais recentes primeiro</p></div></div>${list.length === 0 ? '<div class="empty-state">Nenhuma atividade registrada ainda.</div>' : `<div class="entry-list">${list.map(x => `<div class="entry-row"><div class="entry-date"><strong>${esc(x.type)}${x.title ? ' · ' + esc(x.title) : ''}</strong><span>${esc(fmtDate(x.date))}${x.lvt ? ' · LV Tracker' : ''}${x.minutes ? ' · ' + x.minutes + ' min' : ''}${x.km ? ' · ' + fmt1(x.km) + ' km' : ''}${x.kcal ? ' · ' + fmt0(x.kcal) + ' kcal' : ''}</span>${x.note ? `<small>${esc(x.note)}</small>` : ''}</div>${rowActions('activity', x.id)}</div>`).join('')}</div>`}</section></div></div>`
}

/* ---------- relatórios ---------- */
function reportData(days) {
  const end = today(), start = addDays(end, -(days - 1)), inR = x => x.date >= start && x.date <= end, p = data.profile
  const ws = data.weights.filter(inR).sort(asc), w0 = ws[0], w1 = ws[ws.length - 1]
  let rate = null
  if (ws.length >= 2) { const span = (dateObj(w1.date) - dateObj(w0.date)) / 864e5; if (span >= 3) rate = (w1.weightKg - w0.weightKg) / span * 7 }
  const byDay = {}
  for (const f of data.foods.filter(inR)) { const d = byDay[f.date] || (byDay[f.date] = { kcal: 0, p: 0, c: 0, g: 0 }); d.kcal += f.kcal; d.p += f.p; d.c += f.c; d.g += f.g }
  const logged = Object.keys(byDay), n = logged.length
  const avg = k => n ? logged.reduce((s, d) => s + byDay[d][k], 0) / n : null
  const proteinDays = logged.filter(d => byDay[d].p >= p.proteinG * 0.9).length
  const bars = []
  for (let i = Math.min(days, 30) - 1; i >= 0; i--) { const d = addDays(end, -i), v = byDay[d] ? byDay[d].kcal : 0; bars.push({ x: dateObj(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }), v, tip: `${fmtDate(d)} — ${byDay[d] ? fmt0(v) + ' kcal' : 'sem registro'}` }) }
  const acts = data.activities.filter(inR), cnt = t => acts.filter(a => a.type === t).length
  const mins = acts.reduce((s, a) => s + (a.minutes || 0), 0), weeks = days / 7
  const ms = data.measures.filter(m => inR(m) && m.waist != null).sort(asc), m0 = ms[0], m1 = ms[ms.length - 1]
  const latest = weightsDesc()[0]
  const wAvg = avgWeight(start, end), wPrev = avgWeight(addDays(start, -days), addDays(start, -1))
  const lv = lvtVolume(start, end), sl = sleepAvg(days, end)
  let wat = 0, watN = 0; for (let i = 0; i < days; i++) { const v = waterOf(addDays(end, -i)); if (v > 0) { wat += v; watN++ } }
  return { wAvg, wPrev, lv, sl, water: watN ? wat / watN : null, days, start, end, w0, w1, rate, latest, n, avgKcal: avg('kcal'), avgP: avg('p'), avgC: avg('c'), avgG: avg('g'), proteinDays, bars, acts: acts.length, strength: cnt('Musculação'), cardio: cnt('Cardio'), mins, weeks, m0, m1 }
}
function reportCards(r) {
  const p = data.profile, c = []
  const dw = r.w0 && r.w1 && r.w0 !== r.w1 ? r.w1.weightKg - r.w0.weightKg : null
  c.push(metric('Peso no período', dw === null ? (r.w1 ? fmt(r.w1.weightKg) : '—') : signed(dw), 'kg', dw !== null && dw < 0 ? 'down' : 'scale', dw === null ? (r.w1 ? 'Apenas um registro no período' : 'Sem pesagens no período') : `${fmt(r.w0.weightKg)} → ${fmt(r.w1.weightKg)} kg`))
  c.push(metric('Ritmo semanal', r.rate === null ? '—' : signed(r.rate), r.rate === null ? '' : 'kg/sem', 'trend', r.rate === null ? 'Precisa de 2 pesagens com 3+ dias' : 'Tendência no período'))
  c.push(metric('Desde o início', r.latest ? signed(r.latest.weightKg - p.startingWeightKg) : '—', r.latest ? 'kg' : '', 'scale', `Peso inicial: ${fmt(p.startingWeightKg)} kg`))
  c.push(metric('Calorias (média)', r.n ? fmt0(r.avgKcal) : '—', 'kcal', 'flame', `Meta ${fmt0(p.dailyCalories)} · ${r.n} de ${r.days} dias com registro`))
  c.push(metric('Proteínas (média)', r.n ? fmt0(r.avgP) : '—', 'g', 'activity', r.n ? `Meta ${p.proteinG} g · ${r.proteinDays} dia(s) com 90%+ da meta` : 'Sem alimentação registrada'))
  c.push(metric('Carbo / gordura (média)', r.n ? `${fmt0(r.avgC)} / ${fmt0(r.avgG)}` : '—', 'g', 'apple', `Metas ${p.carbsG} g / ${p.fatG} g`))
  c.push(metric('Atividades', String(r.acts), 'sessões', 'activity', `Musculação ${r.strength} · Cardio ${r.cardio} · ${fmt0(r.mins)} min`))
  c.push(metric('Musculação por semana', r.acts || r.strength ? fmt1(r.strength / r.weeks) : '0', '', 'activity', `Meta ${p.strengthSessionsPerWeek}/sem · Cardio ${fmt1(r.cardio / r.weeks)} (meta ${p.cardioSessionsPerWeek})`))
  const dm = r.m0 && r.m1 && r.m0 !== r.m1 ? r.m1.waist - r.m0.waist : null
  c.push(metric('Cintura no período', dm === null ? (r.m1 ? fmt1(r.m1.waist) : '—') : signed(dm, 1), 'cm', 'target', dm === null ? (r.m1 ? 'Apenas uma medição' : 'Sem medições no período') : `${fmt1(r.m0.waist)} → ${fmt1(r.m1.waist)} cm`))
  c.push(metric('Peso médio', r.wAvg == null ? '—' : fmt(r.wAvg), r.wAvg == null ? '' : 'kg', 'scale', r.wAvg != null && r.wPrev != null ? `${signed(r.wAvg - r.wPrev)} kg vs. período anterior` : 'Sem período anterior para comparar'))
  c.push(metric('Volume de treino', r.lv && r.lv.n ? fmt0(r.lv.vol) : '—', r.lv && r.lv.n ? 'kg' : '', 'activity', r.lv ? `${r.lv.n} treino${r.lv.n === 1 ? '' : 's'} do LV Tracker` : 'LV Tracker não encontrado'))
  c.push(metric('Sono médio', r.sl ? fmt1(r.sl.avg) : '—', r.sl ? 'h' : '', 'trend', r.sl ? `Meta ${fmt1(p.sleepGoalH)} h · ${r.sl.n} noite(s) registrada(s)` : 'Sem sono registrado'))
  return c.join('')
}
function reportText(r) {
  const p = data.profile, L = [`BodyTrack — resumo dos últimos ${r.days} dias (${fmtDate(r.start)} a ${fmtDate(r.end)})`]
  if (r.w0 && r.w1 && r.w0 !== r.w1) L.push(`Peso: ${fmt(r.w0.weightKg)} → ${fmt(r.w1.weightKg)} kg (${signed(r.w1.weightKg - r.w0.weightKg)} kg${r.rate !== null ? `, ${signed(r.rate)} kg/semana` : ''})`)
  else if (r.w1) L.push(`Peso: ${fmt(r.w1.weightKg)} kg (um registro)`)
  else L.push('Peso: sem registros')
  if (r.latest) L.push(`Desde o início: ${signed(r.latest.weightKg - p.startingWeightKg)} kg`)
  L.push(r.n ? `Alimentação (${r.n} dias registrados): média ${fmt0(r.avgKcal)} kcal (meta ${p.dailyCalories}), P ${fmt0(r.avgP)} g, C ${fmt0(r.avgC)} g, G ${fmt0(r.avgG)} g` : 'Alimentação: sem registros')
  L.push(`Atividades: ${r.acts} sessões (musculação ${r.strength}, cardio ${r.cardio}), ${fmt0(r.mins)} min`)
  if (r.wAvg != null) L.push(`Peso médio: ${fmt(r.wAvg)} kg${r.wPrev != null ? ` (${signed(r.wAvg - r.wPrev)} vs. período anterior)` : ''}`)
  if (r.lv && r.lv.n) L.push(`Volume de treino (LV Tracker): ${fmt0(r.lv.vol)} kg em ${r.lv.n} treino(s)`)
  if (r.sl) L.push(`Sono médio: ${fmt1(r.sl.avg)} h`)
  if (r.water != null) L.push(`Água média: ${fmt0(r.water)} ml/dia`)
  if (r.m0 && r.m1) L.push(`Cintura: ${fmt1(r.m0.waist)} → ${fmt1(r.m1.waist)} cm`)
  return L.join('\n')
}
function reportsPage() {
  const r = reportData(state.reportDays), hasCal = r.bars.some(b => b.v > 0)
  return `<div class="page-stack">${heading('RESUMO', 'Relatórios', 'Veja como foi o período com os dados que você registrou.', `<button class="secondary-btn" data-action="copy-report">${icon('copy', 15)} Copiar resumo</button>`)}
  <div class="subtabs">${[7, 30, 90].map(d => `<button class="${state.reportDays === d ? 'on' : ''}" data-action="report-days" data-id="${d}">${d} dias</button>`).join('')}</div>
  <div class="section-label">${esc(fmtDate(r.start))} A ${esc(fmtDate(r.end))}</div><div class="metrics-grid">${reportCards(r)}</div>
  <section class="panel"><div class="panel-heading"><div><h2>Calorias por dia</h2><p>${state.reportDays > 30 ? 'Últimos 30 dias · ' : ''}Linha tracejada = sua meta</p></div></div>${hasCal ? chartBox('c-cal', { type: 'bars', points: r.bars, goal: data.profile.dailyCalories, label: 'Calorias por dia' }) : emptyChart('Sem alimentação no período', 'Registre refeições na aba Alimentação para ver o gráfico.')}</section></div>`
}

/* ---------- configurações / outras ---------- */
const FIELDS = [['age', 'Idade'], ['heightCm', 'Altura (cm)'], ['startingWeightKg', 'Peso inicial (kg)'], ['startingWaistCm', 'Cintura inicial (cm)'], ['dailyCalories', 'Meta calórica diária (kcal)'], ['proteinG', 'Proteínas (g)'], ['carbsG', 'Carboidratos (g)'], ['fatG', 'Gorduras (g)'], ['strengthSessionsPerWeek', 'Musculação por semana'], ['cardioSessionsPerWeek', 'Cardio por semana'], ['goalWeightKg', 'Peso desejado (kg), 0 = sem meta'], ['waterGoalMl', 'Meta de água por dia (ml)'], ['sleepGoalH', 'Meta de sono (horas)']]
function settingsPage() {
  const p = data.profile
  return `<div class="page-stack">${heading('PERSONALIZAÇÃO', 'Configurações', 'Gerencie seu perfil e suas metas.', '<button class="secondary-btn" data-action="back">Voltar ao dashboard</button>')}
  <section class="panel settings-panel"><form data-form="settings"><label class="settings-name">Nome do projeto<input name="name" value="${esc(p.name)}" required/></label><div class="settings-grid">${FIELDS.map(([k, l]) => `<label>${l}<input name="${k}" type="number" min="0" step="any" inputmode="decimal" value="${esc(p[k])}" required/></label>`).join('')}</div><p class="success-message" hidden></p><button class="primary-btn">Salvar configurações</button></form></section>
  <section class="panel settings-panel"><div class="panel-heading"><div><h2>LV Tracker</h2><p>Treinos enviados automaticamente</p></div></div><label class="switch-row"><input type="checkbox" id="lvt-toggle" ${data.lvtSync ? 'checked' : ''}/><span>Importar treinos do LV Tracker automaticamente</span></label><p class="backup-hint" id="lvt-status">${esc(lvtStatusText())}</p><div class="backup-actions"><button type="button" class="secondary-btn" data-action="lvt-sync">Sincronizar agora</button></div></section>
  <section class="panel settings-panel"><div class="panel-heading"><div><h2>Backup dos dados</h2><p>Seus dados ficam só neste aparelho</p></div></div><p class="backup-hint">Se você limpar os dados do navegador, desinstalar o app ou trocar de celular, tudo some. Exporte um backup de vez em quando (inclui peso, alimentação, medidas, atividades e fotos) e guarde no Drive, e-mail ou WhatsApp.</p>
  <p class="backup-hint">${data.lastBackup ? 'Último backup: ' + esc(fmtDate(data.lastBackup.slice(0, 10))) : 'Você ainda não exportou nenhum backup.'}</p><div class="backup-actions"><button type="button" class="primary-btn" data-action="export">Exportar backup</button><button type="button" class="secondary-btn" data-action="import">Restaurar backup</button><input type="file" id="import-file" accept="application/json,.json"/></div><p class="success-message" id="backup-msg" style="margin-top:14px" ${state.backupMsg ? '' : 'hidden'}>${esc(state.backupMsg)}</p></section></div>`
}
function modalHTML() {
  const m = state.modal; if (!m) return ''
  const byId = id => state.photos && state.photos.find(f => f.id === id)
  if (m.type === 'photo') {
    const f = byId(m.id); if (!f) return ''
    return `<button class="modal-scrim" data-action="close-modal" aria-label="Fechar"></button><div class="modal-card"><img src="${state.photoUrls[f.id]}" alt="Foto"/><div class="modal-bar"><span>${esc(fmtDate(f.date))} · ${esc(f.label)}</span><div><button class="icon-btn danger" data-action="del-photo" data-id="${f.id}" aria-label="Excluir foto">${icon('trash', 16)}</button><button class="icon-btn" data-action="close-modal" aria-label="Fechar">${icon('x', 16)}</button></div></div></div>`
  }
  const all = [...(state.photos || [])].sort(asc)
  let a = all[0], b = all[all.length - 1]
  if (m.a != null) { a = byId(m.a); b = byId(m.b); if (a && b && a.date > b.date) [a, b] = [b, a] }
  if (!a || a === b) return ''
  const cell = f => `<figure><img src="${state.photoUrls[f.id]}" alt="Foto"/><figcaption>${esc(fmtDate(f.date))} · ${esc(f.label)}</figcaption></figure>`
  return `<button class="modal-scrim" data-action="close-modal" aria-label="Fechar"></button><div class="modal-card wide"><div class="compare">${cell(a)}${cell(b)}</div><div class="modal-bar"><span>${m.a != null ? 'Comparação' : 'Primeira e última foto'}</span><button class="icon-btn" data-action="close-modal" aria-label="Fechar">${icon('x', 16)}</button></div></div>`
}

/* ---------- LV Tracker (mesmo endereço luizpedro28.github.io) ---------- */
function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg
  document.body.appendChild(t); setTimeout(() => t.remove(), 4500)
}
function lvtLogs() {
  try { const r = JSON.parse(localStorage.getItem('lvt_logs')); return Array.isArray(r) ? r : null } catch (e) { return null }
}
/* Importa cada treino finalizado no LV Tracker como atividade de musculação. Idempotente: cada treino entra uma única vez. */
function syncLvt(force) {
  if (!data.lvtSync && !force) return 0
  const logs = lvtLogs(); if (!logs) return 0
  const seen = new Set(data.lvtSeen); let n = 0, changed = false
  let deleted = []; try { const r = JSON.parse(localStorage.getItem('lvt_deleted')); if (Array.isArray(r)) deleted = r } catch (e) {}
  for (const k of deleted) {
    const i = data.activities.findIndex(a => a.lvt === k)
    if (i >= 0) { data.activities.splice(i, 1); changed = true }
  }
  for (const l of [...logs].reverse()) {
    if (!l || typeof l.date !== 'string') continue
    const key = typeof l.uid === 'string' && l.uid ? l.uid : l.date
    const rev = Number(l.rev) || 0
    const act = data.activities.find(a => a.lvt === key)
    if (act && (Number(act.lvtRev) || 0) === rev) continue
    if (!act && seen.has(key)) { if (!rev) continue; if (deleted.includes(key)) continue }
    const when = new Date(l.date); if (isNaN(when)) continue
    seen.add(key); changed = true
    const rows = Array.isArray(l.rows) ? l.rows : []
    if (!rows.length) continue
    const vol = rows.reduce((s, r) => s + (+r.kg || 0) * (+r.reps || 0), 0), exs = new Set(rows.map(r => r.exercise)).size
    const sec = Number(l.durationSec), mins = isFinite(sec) && sec > 0 ? Math.max(1, Math.round(sec / 60)) : null
    const fields = { date: when.toLocaleDateString('en-CA'), title: String(l.name || 'Treino').slice(0, 80), minutes: mins, note: `${rows.length} séries · ${exs} exercício${exs === 1 ? '' : 's'} · volume ${fmt0(vol)} kg`, lvtRev: rev }
    if (act) { Object.assign(act, fields); n++ }
    else { data.activities.push({ id: nextId(), type: 'Musculação', kcal: null, km: null, lvt: key, ...fields }); n++ }
  }
  if (changed) { data.lvtSeen = [...seen]; save() }
  return n
}
/* Traz pesos registrados no LV Tracker (só datas que ainda não existem aqui). */
function syncLvtWeights() {
  let arr; try { arr = JSON.parse(localStorage.getItem('lvt_bodylog')) } catch (e) { return 0 }
  if (!Array.isArray(arr)) return 0
  const have = new Set(data.weights.map(w => w.date)); let n = 0
  for (const e of arr) {
    const kg = Number(e && e.kg)
    if (e && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && kg >= 20 && kg <= 400 && !have.has(e.date)) { data.weights.push({ id: nextId(), date: e.date, weightKg: Math.round(kg * 10) / 10 }); have.add(e.date); n++ }
  }
  if (n) save()
  return n
}
function lvtStatusText() {
  const logs = lvtLogs(), got = data.activities.filter(a => a.lvt).length
  if (!logs) return 'Não encontrei treinos do LV Tracker neste navegador. Abra o LV Tracker pelo endereço luizpedro28.github.io, no mesmo navegador, e finalize um treino.'
  return `${logs.length} treino${logs.length === 1 ? '' : 's'} no LV Tracker · ${got} já ${got === 1 ? 'está' : 'estão'} nas Atividades.`
}
function afterLvtSync(n) {
  const w = syncLvtWeights()
  if (w) { toast(`${w} peso${w === 1 ? '' : 's'} trazido${w === 1 ? '' : 's'} do LV Tracker.`); render(); return }
  if (!n) return
  toast(`${n} treino${n === 1 ? '' : 's'} sincronizado${n === 1 ? '' : 's'} com o LV Tracker.`)
  const a = document.activeElement
  if (!a || !['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName)) render()
}

/* ---------- render ---------- */
function render() {
  for (const k in charts) delete charts[k]
  const pages = { dashboard: dashboardPage, food: foodPage, progress: progressPage, activities: activitiesPage, reports: reportsPage }
  const page = state.settings ? settingsPage() : pages[state.section]()
  const crumb = state.settings ? 'Configurações' : TITLES[state.section]
  const on = id => state.section === id && !state.settings
  $('#app').innerHTML = `<div class="app-shell">${state.menu ? '<button class="scrim" data-action="menu-close" aria-label="Fechar menu"></button>' : ''}
  <aside class="sidebar ${state.menu ? 'sidebar-open' : ''}"><div class="brand"><div class="brand-mark">${icon('activity', 20)}</div><span>body<span class="lime">track</span></span><button class="mobile-close" data-action="menu-close" aria-label="Fechar">${icon('x', 19)}</button></div><div class="nav-caption">MENU PRINCIPAL</div>
  <nav>${NAV.map(n => `<button class="nav-item ${on(n.id) ? 'active' : ''}" data-action="nav" data-id="${n.id}">${icon(n.icon)}<span>${n.label}</span>${on(n.id) ? '<i></i>' : ''}</button>`).join('')}</nav>
  <div class="sidebar-bottom"><div class="nav-caption">PREFERÊNCIAS</div><button class="nav-item ${state.settings ? 'active' : ''}" data-action="settings">${icon('settings')}<span>Configurações</span></button><div class="local-note"><span class="status-dot"></span> Dados salvos neste dispositivo</div></div></aside>
  <main class="main-area"><header class="topbar"><button class="mobile-menu" data-action="menu-open" aria-label="Abrir menu">${icon('menu', 24)}</button><div class="breadcrumb">BodyTrack <span>/</span> ${crumb}</div><button class="top-settings" data-action="settings" aria-label="Configurações">${icon('settings', 19)}</button></header>
  <div class="content">${page}</div>
  <nav class="mobile-bottom-nav" aria-label="Navegação principal">${NAV.map(n => `<button class="${on(n.id) ? 'selected' : ''}" data-action="nav" data-id="${n.id}">${icon(n.icon)}<span>${n.short}</span></button>`).join('')}</nav></main>${state.modal ? `<div class="modal">${modalHTML()}</div>` : ''}</div>`
  drawCharts()
}
function go(section) { state.section = section; state.settings = false; state.menu = false; state.editing = {}; state.modal = null; render(); window.scrollTo(0, 0) }
function focusForm(kind) { const f = $('#form-' + kind); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' }) }

/* ---------- backup ---------- */
const blobToDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b) })
async function exportBackup() {
  let photos = []
  try { photos = await Promise.all((await idb.all()).map(async p => ({ date: p.date, label: p.label, createdAt: p.createdAt, dataUrl: await blobToDataURL(p.blob) }))) } catch (e) { /* sem fotos */ }
  const strip = ({ id, ...r }) => r
  const out = { app: 'bodytrack', version: 2, exportedAt: new Date().toISOString(), profile: { id: 'main', ...data.profile }, weights: data.weights.map(strip), foods: data.foods.map(strip), measures: data.measures.map(strip), activities: data.activities.map(strip), lvtSeen: data.lvtSeen, lvtSync: data.lvtSync, water: data.water, sleep: data.sleep, meals: data.meals.map(strip), photos }
  const name = `bodytrack-backup-${today()}.json`
  data.lastBackup = new Date().toISOString(); save()
  const blob = new Blob([JSON.stringify(out)], { type: 'application/json' })
  try {
    const file = new File([blob], name, { type: 'application/json' })
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Backup BodyTrack' }); return name }
  } catch (e) { if (e && e.name === 'AbortError') return name }
  const url = URL.createObjectURL(blob), a = document.createElement('a')
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
  return name
}
function parseBackup(text) {
  const bad = m => new Error(m || 'O arquivo não é um backup válido do BodyTrack.')
  let b; try { b = JSON.parse(text) } catch (e) { throw bad() }
  if (!b || b.app !== 'bodytrack' || !Array.isArray(b.weights)) throw bad()
  const isD = d => typeof d === 'string' && !isNaN(Date.parse(d)), isN = v => typeof v === 'number' && isFinite(v), str = v => typeof v === 'string' ? v : ''
  const arr = k => Array.isArray(b[k]) ? b[k] : []
  const weights = b.weights.map(w => { if (!w || !isN(w.weightKg) || !isD(w.date)) throw bad('Backup contém registros de peso inválidos.'); return { weightKg: w.weightKg, date: w.date.slice(0, 10), note: str(w.note), createdAt: str(w.createdAt) || new Date().toISOString() } })
  const foods = arr('foods').map(f => { if (!f || !str(f.name) || !isD(f.date) || !isN(f.kcal)) throw bad('Backup contém alimentos inválidos.'); return { date: f.date.slice(0, 10), meal: MEALS.includes(f.meal) ? f.meal : MEALS[0], name: f.name, kcal: f.kcal, p: isN(f.p) ? f.p : 0, c: isN(f.c) ? f.c : 0, g: isN(f.g) ? f.g : 0 } })
  const measures = arr('measures').map(m => { if (!m || !isD(m.date)) throw bad('Backup contém medidas inválidas.'); const o = { date: m.date.slice(0, 10) }; MEASURES.forEach(([k]) => { if (isN(m[k])) o[k] = m[k] }); return o })
  const activities = arr('activities').map(a => { if (!a || !isD(a.date) || !ACT_TYPES.includes(a.type)) throw bad('Backup contém atividades inválidas.'); return { date: a.date.slice(0, 10), type: a.type, title: str(a.title), minutes: isN(a.minutes) ? a.minutes : null, kcal: isN(a.kcal) ? a.kcal : null, km: isN(a.km) ? a.km : null, note: str(a.note), ...(str(a.lvt) ? { lvt: a.lvt, lvtRev: isN(a.lvtRev) ? a.lvtRev : 0 } : {}) } })
  const photos = arr('photos').filter(p => p && isD(p.date) && typeof p.dataUrl === 'string' && p.dataUrl.startsWith('data:image/')).map(p => ({ date: p.date.slice(0, 10), label: str(p.label) || 'Outra', createdAt: str(p.createdAt), dataUrl: p.dataUrl }))
  let profile = null
  if (b.profile && typeof b.profile === 'object') { const { id, ...rest } = b.profile; profile = { ...DEFAULT_PROFILE, ...rest } }
  return { weights, foods, measures, activities, photos, profile, lvtSeen: arr('lvtSeen').filter(x => typeof x === 'string'), lvtSync: b.lvtSync !== false, water: Object.fromEntries(Object.entries(obj(b.water)).filter(([d, v]) => isD(d) && isN(v) && v >= 0)), sleep: Object.fromEntries(Object.entries(obj(b.sleep)).filter(([d, v]) => isD(d) && v && isN(v.h) && v.h >= 0 && v.h <= 24).map(([d, v]) => [d, { h: v.h, q: isN(v.q) ? v.q : 0 }])), meals: (Array.isArray(b.meals) ? b.meals : []).filter(m => m && str(m.name) && Array.isArray(m.items)).map(m => ({ name: str(m.name), items: m.items.filter(i => i && str(i.name)).map(i => ({ meal: MEALS.includes(i.meal) ? i.meal : MEALS[0], name: str(i.name), kcal: isN(i.kcal) ? i.kcal : 0, p: isN(i.p) ? i.p : 0, c: isN(i.c) ? i.c : 0, g: isN(i.g) ? i.g : 0 })) })) }
}
async function restoreBackup(b) {
  const withIds = l => l.map(x => ({ id: nextId(), ...x }))
  data.nextId = 1
  data.weights = withIds(b.weights); data.foods = withIds(b.foods); data.measures = withIds(b.measures); data.activities = withIds(b.activities)
  if (b.profile) data.profile = b.profile
  data.lvtSeen = b.lvtSeen; data.lvtSync = b.lvtSync; data.water = b.water; data.sleep = b.sleep; data.meals = withIds(b.meals)
  save()
  try {
    await idb.clear()
    for (const p of b.photos) await idb.put({ date: p.date, label: p.label, createdAt: p.createdAt || new Date().toISOString(), blob: await (await fetch(p.dataUrl)).blob() })
  } catch (e) { /* fotos não restauradas */ }
  state.photos = null
}

/* ---------- eventos ---------- */
const LISTS = { weight: 'weights', food: 'foods', measure: 'measures', activity: 'activities' }
document.addEventListener('click', async ev => {
  const pt = ev.target.closest('[data-pt]')
  if (pt) { const cfg = charts[pt.dataset.c], q = cfg && cfg.points[+pt.dataset.pt], r = pt.closest('.panel') && $('.chart-readout', pt.closest('.panel')); if (q && r) r.textContent = q.tip; return }
  const el = ev.target.closest('[data-action]'); if (!el) return
  const id = Number(el.dataset.id), kind = el.dataset.kind
  switch (el.dataset.action) {
    case 'nav': go(el.dataset.id); break
    case 'tab': state.tab = el.dataset.id; state.editing = {}; render(); break
    case 'goto-measures': state.tab = 'medidas'; go('progress'); break
    case 'settings': state.settings = true; state.menu = false; render(); window.scrollTo(0, 0); break
    case 'back': go('dashboard'); break
    case 'menu-open': state.menu = true; render(); break
    case 'menu-close': state.menu = false; render(); break
    case 'new-entry': state.editing = {}; render(); focusForm(kind); break
    case 'cancel-edit': delete state.editing[kind]; render(); break
    case 'edit': state.editing[kind] = id; render(); focusForm(kind); break
    case 'del': {
      if (!confirm('Excluir este registro?')) break
      const k = LISTS[kind]; data[k] = data[k].filter(x => x.id !== id); save(); delete state.editing[kind]; render(); break
    }
    case 'food-day': state.foodDate = addDays(state.foodDate, Number(el.dataset.delta)); render(); break
    case 'copy-day': {
      const prev = [...new Set(data.foods.filter(f => f.date < state.foodDate).map(f => f.date))].sort().pop()
      if (!prev) { alert('Não há dias anteriores com alimentos registrados.'); break }
      const src = data.foods.filter(f => f.date === prev)
      if (!confirm(`Copiar ${src.length} item(ns) de ${fmtDate(prev)} para ${fmtDate(state.foodDate)}?`)) break
      src.forEach(f => data.foods.push({ ...f, id: nextId(), date: state.foodDate })); save(); render(); break
    }
    case 'remind-go': { const to = el.dataset.id; if (to === 'settings') { state.settings = true; render(); window.scrollTo(0, 0) } else go(to); break }
    case 'remind-hide': state.dismissed[el.dataset.id] = true; render(); break
    case 'water': { const d = state.foodDate, v = Math.max(0, waterOf(d) + Number(el.dataset.ml)); if (v) data.water[d] = v; else delete data.water[d]; save(); render(); break }
    case 'del-sleep': delete data.sleep[el.dataset.date]; save(); render(); break
    case 'quick-food': {
      const hit = [...data.foods].sort(desc).find(f => f.name === el.dataset.name); if (!hit) break
      const { id: _i, ...rest } = hit; data.foods.push({ ...rest, id: nextId(), date: state.foodDate, meal: state.lastMeal || hit.meal }); save(); toast(`${hit.name} adicionado.`); render(); break
    }
    case 'fav-save': {
      const items = data.foods.filter(f => f.date === state.foodDate && f.meal === el.dataset.meal); if (!items.length) break
      const name = (prompt('Nome da refeição favorita:', el.dataset.meal) || '').trim(); if (!name) break
      data.meals.push({ id: nextId(), name: name.slice(0, 60), items: items.map(f => ({ meal: f.meal, name: f.name, kcal: f.kcal, p: f.p, c: f.c, g: f.g })) }); save(); toast('Favorita salva.'); render(); break
    }
    case 'fav-add': {
      const m = data.meals.find(x => x.id === id); if (!m) break
      m.items.forEach(i => data.foods.push({ ...i, id: nextId(), date: state.foodDate })); save(); toast(`${m.name} adicionada ao dia.`); render(); break
    }
    case 'fav-del': if (confirm('Excluir esta favorita?')) { data.meals = data.meals.filter(x => x.id !== id); save(); render() } break
    case 'pick-compare': state.picking = !state.picking; state.picked = []; render(); break
    case 'pick-photo': $('#photo-file').click(); break
    case 'open-photo':
      if (state.picking) { state.picked = state.picked.includes(id) ? state.picked.filter(x => x !== id) : [...state.picked, id]; if (state.picked.length === 2) { state.modal = { type: 'compare', a: state.picked[0], b: state.picked[1] }; state.picking = false; state.picked = [] } render(); break }
      state.modal = { type: 'photo', id }; render(); break
    case 'compare': state.modal = { type: 'compare' }; render(); break
    case 'close-modal': state.modal = null; render(); break
    case 'del-photo': if (confirm('Excluir esta foto?')) { await idb.del(id); state.modal = null; state.photos = null; render() } break
    case 'report-days': state.reportDays = id; render(); break
    case 'copy-report': {
      const t = reportText(reportData(state.reportDays))
      try { await navigator.clipboard.writeText(t); el.lastChild.textContent = ' Copiado!' } catch (e) { prompt('Copie o resumo:', t) }
      break
    }
    case 'lvt-sync': {
      const n = syncLvt(true)
      if (n) afterLvtSync(n); else { toast(lvtLogs() ? 'Nenhum treino novo no LV Tracker.' : 'Não encontrei dados do LV Tracker neste navegador.'); const st = $('#lvt-status'); if (st) st.textContent = lvtStatusText() }
      break
    }
    case 'export': { const n = await exportBackup(); const m = $('#backup-msg'); m.textContent = 'Backup gerado: ' + n; m.hidden = false; break }
    case 'import': $('#import-file').click(); break
  }
})
document.addEventListener('submit', ev => {
  ev.preventDefault()
  const form = ev.target, kind = form.dataset.form, err = $('.form-error', form)
  const fail = m => { err.textContent = m; err.hidden = false }
  const upsert = (list, rec) => {
    const eid = state.editing[kind]
    if (eid != null) { const e = list.find(x => x.id === eid); if (!e) return fail('Este registro não existe mais.'), false; Object.assign(e, rec) } else list.push({ id: nextId(), ...rec })
    if (!save()) return false
    delete state.editing[kind]; return true
  }
  if (kind === 'weight') {
    const v = num(form.weight.value), d = form.date.value
    if (v === null || isNaN(v) || v < 20 || v > 500) return fail('Informe um peso entre 20 e 500 kg.')
    if (!d || isNaN(Date.parse(d))) return fail('Informe uma data válida.')
    if (upsert(data.weights, { weightKg: v, date: d, note: form.note.value.trim(), createdAt: new Date().toISOString() })) render()
  } else if (kind === 'food') {
    const name = form.name.value.trim(), vals = ['kcal', 'p', 'c', 'g'].map(k => num(form[k].value))
    if (!name) return fail('Informe o nome do alimento.')
    if (vals.some(v => isNaN(v) || (v !== null && (v < 0 || v > 20000)))) return fail('Use apenas números positivos nos valores nutricionais.')
    let [kcal, pr, c, g] = vals
    if (kcal === null && pr === null && c === null && g === null) return fail('Informe as calorias ou os macros.')
    pr = pr || 0; c = c || 0; g = g || 0; if (kcal === null) kcal = pr * 4 + c * 4 + g * 9
    state.lastMeal = form.meal.value
    if (upsert(data.foods, { date: state.foodDate, meal: form.meal.value, name, kcal: Math.round(kcal * 10) / 10, p: pr, c, g })) render()
  } else if (kind === 'measure') {
    const d = form.date.value, rec = { date: d }; let any = false
    if (!d || isNaN(Date.parse(d))) return fail('Informe uma data válida.')
    for (const [k] of MEASURES) { const v = num(form[k].value); if (v === null) continue; if (isNaN(v) || v < 10 || v > 300) return fail('Medidas devem estar entre 10 e 300 cm.'); rec[k] = v; any = true }
    if (!any) return fail('Preencha pelo menos uma medida.')
    const eid = state.editing.measure, e = eid != null && data.measures.find(m => m.id === eid)
    if (e) MEASURES.forEach(([k]) => delete e[k])
    if (upsert(data.measures, rec)) render()
  } else if (kind === 'activity') {
    const d = form.date.value, mins = num(form.minutes.value), kc = num(form.kcal.value), km = num(form.km.value)
    if (!d || isNaN(Date.parse(d))) return fail('Informe uma data válida.')
    if ([mins, kc, km].some(v => v !== null && (isNaN(v) || v < 0 || v > 100000)) || (mins !== null && mins > 1440)) return fail('Confira duração, calorias e distância (números positivos).')
    if (upsert(data.activities, { type: form.type.value, date: d, title: form.title.value.trim(), minutes: mins, kcal: kc, km, note: form.note.value.trim() })) render()
  } else if (kind === 'sleep') {
    const h = num(form.h.value)
    if (h === null || isNaN(h) || h < 0 || h > 24) return fail('Informe as horas dormidas (0 a 24).')
    data.sleep[today()] = { h, q: Number(form.q.value) || 0 }
    if (save()) render()
  } else if (kind === 'settings') {
    const msg = $('.success-message', form), next = { ...data.profile, name: form.name.value.trim() }
    for (const [k] of FIELDS) next[k] = Number(form[k].value)
    const bad = !next.name || FIELDS.some(([k]) => !isFinite(next[k]) || next[k] < 0) || next.heightCm <= 0 || next.dailyCalories <= 0 || (next.goalWeightKg > 0 && next.goalWeightKg < 20)
    msg.hidden = false
    if (bad) { msg.style.color = '#ff9b91'; msg.textContent = 'Confira os campos: use valores numéricos positivos.'; return }
    data.profile = next
    msg.style.color = ''; msg.textContent = save() ? 'Configurações salvas neste dispositivo.' : 'Não foi possível salvar.'
  }
})
document.addEventListener('input', ev => {
  const t = ev.target, form = t.form
  if (!form || form.dataset.form !== 'food' || t.name !== 'name' || state.editing.food != null) return
  const hit = [...data.foods].sort(desc).find(f => f.name.toLowerCase() === t.value.trim().toLowerCase())
  if (hit && ['kcal', 'p', 'c', 'g'].every(k => form[k].value === '')) { form.kcal.value = hit.kcal; form.p.value = hit.p; form.c.value = hit.c; form.g.value = hit.g; if (MEALS.includes(hit.meal)) form.meal.value = hit.meal }
})
document.addEventListener('change', async ev => {
  const t = ev.target
  if (t.id === 'food-date') { if (t.value) { state.foodDate = t.value; render() } return }
  if (t.id === 'lvt-toggle') { data.lvtSync = t.checked; save(); if (t.checked) afterLvtSync(syncLvt()); return }
  if (t.id === 'measure-key') { state.mKey = t.value; render(); return }
  if (t.id === 'photo-file') {
    const f = t.files[0], form = t.form; t.value = ''; if (!f) return
    const err = $('.form-error', form), date = form.date.value || today(), label = form.label.value
    try {
      const blob = await shrinkImage(f)
      await idb.put({ date, label, createdAt: new Date().toISOString(), blob })
      state.photos = null; render()
    } catch (e) { err.textContent = 'Não foi possível salvar a foto. Tente outra imagem.'; err.hidden = false }
    return
  }
  if (t.id !== 'import-file') return
  const f = t.files[0]; t.value = ''; if (!f) return
  try {
    const b = parseBackup(await f.text())
    if (!confirm(`Restaurar backup com ${b.weights.length} pesos, ${b.foods.length} alimentos, ${b.measures.length} medidas, ${b.activities.length} atividades e ${b.photos.length} fotos? Os dados atuais serão substituídos.`)) return
    await restoreBackup(b); state.backupMsg = 'Backup restaurado com sucesso.'
  } catch (e) { state.backupMsg = e.message || 'Não foi possível restaurar o backup.' }
  render()
})
let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(drawCharts, 150) })
document.addEventListener('keydown', e => { if (e.key === 'Escape' && state.modal) { state.modal = null; render() } })

/* ---------- início ---------- */
syncLvt(); syncLvtWeights()
render()
window.addEventListener('storage', e => { if (e.key === 'lvt_logs' || e.key === 'lvt_bodylog' || e.key === 'lvt_deleted') afterLvtSync(syncLvt()) })
window.addEventListener('focus', () => afterLvtSync(syncLvt()))
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') afterLvtSync(syncLvt()) })
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}))
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {})
