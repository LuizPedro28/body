'use strict'
/* BodyTrack — app estático (sem build, sem servidor). Dados ficam no localStorage do aparelho. */

const KEY = 'bodytrack:v1'
const DEFAULT_PROFILE = { name: 'BodyTrack', age: 19, heightCm: 174, startingWeightKg: 99.98, startingWaistCm: 101, dailyCalories: 2600, proteinG: 180, carbsG: 301, fatG: 75, strengthSessionsPerWeek: 4, cardioSessionsPerWeek: 2 }

/* ---------- dados ---------- */
function load() {
  try {
    const r = JSON.parse(localStorage.getItem(KEY))
    if (r && Array.isArray(r.weights)) return { profile: { ...DEFAULT_PROFILE, ...r.profile }, weights: r.weights, nextId: r.nextId || 1 + Math.max(0, ...r.weights.map(w => w.id || 0)) }
  } catch (e) { /* sem dados ainda */ }
  return { profile: { ...DEFAULT_PROFILE }, weights: [], nextId: 1 }
}
let data = load()
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true }
  catch (e) { alert('Não foi possível salvar os dados neste navegador. Verifique o espaço e as permissões.'); return false }
}

/* ---------- utilidades ---------- */
const $ = (sel, root = document) => root.querySelector(sel)
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const fmt = (n, d = 2) => Number(n).toFixed(d).replace('.', ',')
const today = () => new Date().toLocaleDateString('en-CA')
const dateObj = d => new Date(d + 'T12:00:00')
const fmtDate = d => dateObj(d).toLocaleDateString('pt-BR')
const fmtShort = d => dateObj(d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
const byDateDesc = () => [...data.weights].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)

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
  up: '<path d="M7 17 17 7M7 7h10v10"/>'
}
const icon = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`

/* ---------- estado de tela ---------- */
const state = { section: 'dashboard', settings: false, menu: false, editId: null, backupMsg: '' }
let chartEntries = []
const NAV = [
  { id: 'dashboard', label: 'Dashboard', short: 'Início', icon: 'dash' },
  { id: 'food', label: 'Alimentação', short: 'Alimentação', icon: 'apple' },
  { id: 'progress', label: 'Evolução', short: 'Evolução', icon: 'trend' },
  { id: 'activities', label: 'Atividades', short: 'Atividades', icon: 'activity' },
  { id: 'reports', label: 'Relatórios', short: 'Relatórios', icon: 'clip' }
]
const TITLES = { dashboard: 'Dashboard', food: 'Alimentação', progress: 'Evolução', activities: 'Atividades', reports: 'Relatórios' }

/* ---------- gráfico (SVG feito à mão) ---------- */
function chartHTML(entriesAsc, id) {
  if (!entriesAsc.length) return '<div class="empty-chart"><span>Seu gráfico aparecerá aqui</span><small>Adicione seu primeiro registro de peso para acompanhar a evolução.</small></div>'
  return `<div class="chart-wrap" id="${id}"></div><div class="chart-readout">Toque em um ponto para ver o valor</div>`
}
function drawChart() {
  const box = $('.chart-wrap'); if (!box) return
  const list = chartEntries
  const W = box.clientWidth || 600, H = box.clientHeight || 230
  const L = 40, R = 14, T = 12, B = 26, iw = W - L - R, ih = H - T - B
  const ws = list.map(e => e.weightKg)
  const lo = Math.min(...ws) - 2, hi = Math.max(...ws) + 2
  const x = i => list.length === 1 ? L + iw / 2 : L + (iw * i) / (list.length - 1)
  const y = v => T + ih - ((v - lo) / (hi - lo)) * ih
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de evolução do peso">`
  for (let k = 0; k <= 3; k++) {
    const v = lo + ((hi - lo) * k) / 3, yy = y(v)
    s += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="#29312b" stroke-dasharray="3 5"/><text x="${L - 8}" y="${yy + 4}" text-anchor="end" fill="#8c978d" font-size="11">${Math.round(v)}</text>`
  }
  const step = Math.max(1, Math.ceil(list.length / Math.max(2, Math.floor(iw / 62))))
  list.forEach((e, i) => { if (i % step === 0) s += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" fill="#8c978d" font-size="11">${esc(fmtShort(e.date))}</text>` })
  if (list.length > 1) s += `<polyline fill="none" stroke="#b7ed65" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="${list.map((e, i) => `${x(i)},${y(e.weightKg)}`).join(' ')}"/>`
  list.forEach((e, i) => {
    s += `<circle cx="${x(i)}" cy="${y(e.weightKg)}" r="4" fill="#b7ed65" stroke="#172018" stroke-width="2"/><circle data-pt="${i}" cx="${x(i)}" cy="${y(e.weightKg)}" r="16" fill="transparent"/>`
  })
  box.innerHTML = s + '</svg>'
}

/* ---------- páginas ---------- */
function metric(label, value, unit, ic, detail) {
  return `<div class="metric-card"><div class="metric-top"><span>${label}</span><span class="metric-icon">${icon(ic, 17)}</span></div><div class="metric-value">${value}<small>${unit || ''}</small></div>${detail ? `<div class="metric-detail">${detail}</div>` : ''}</div>`
}
function dashboardPage() {
  const p = data.profile, w = byDateDesc(), latest = w[0], prev = w[1]
  const diff = latest && prev ? latest.weightKg - prev.weightKg : null
  const dateChip = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })
  chartEntries = [...data.weights].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
  return `<div class="welcome-row"><div><div class="eyebrow">VISÃO GERAL</div><h1>Seu progresso, <span>em foco.</span></h1><p>Um passo de cada vez. Acompanhe seus indicadores.</p></div><div class="date-chip">${esc(dateChip)}</div></div>
  <div class="section-label">INDICADORES PRINCIPAIS</div><div class="metrics-grid">
  ${metric(latest ? 'Peso atual' : 'Peso inicial', fmt(latest ? latest.weightKg : p.startingWeightKg), 'kg', 'scale', latest ? 'Último registro' : 'Ainda não há pesagens registradas')}
  ${metric('Meta calórica', p.dailyCalories.toLocaleString('pt-BR'), 'kcal', 'flame', 'Objetivo diário')}
  ${metric('Variação entre registros', diff === null ? '—' : (diff > 0 ? '+' : '') + fmt(diff), diff === null ? '' : 'kg', diff !== null && diff < 0 ? 'down' : 'up', 'Comparação com registro anterior')}
  ${metric('Cintura inicial', esc(p.startingWaistCm), 'cm', 'target', 'Medida de referência')}
  ${metric('Calorias consumidas', '—', 'kcal', 'flame', 'Aguardando diário alimentar')}
  ${metric('Calorias restantes', '—', 'kcal', 'target', 'Disponível após registrar refeições')}
  ${metric('Proteínas consumidas', '—', 'g', 'activity', 'Meta: ' + esc(p.proteinG) + ' g')}
  ${metric('Carboidratos consumidos', '—', 'g', 'apple', 'Meta: ' + esc(p.carbsG) + ' g')}
  ${metric('Gorduras consumidas', '—', 'g', 'utensils', 'Meta: ' + esc(p.fatG) + ' g')}
  </div>
  <div class="dashboard-grid"><section class="panel chart-panel"><div class="panel-heading"><div><h2>Evolução do peso</h2><p>Histórico registrado no aplicativo</p></div><button class="text-btn" data-action="nav" data-id="progress">Ver histórico ${icon('trend', 15)}</button></div>${chartHTML(chartEntries, 'chart')}</section>
  <section class="panel goals-panel"><div class="panel-heading"><div><h2>Metas nutricionais</h2><p>Seus objetivos diários configurados</p></div></div><div class="goal-total"><strong>${p.dailyCalories.toLocaleString('pt-BR')}</strong><span>kcal / dia</span></div>
  ${[['Proteínas', p.proteinG], ['Carboidratos', p.carbsG], ['Gorduras', p.fatG]].map(([l, v]) => `<div class="goal-row"><span>${l}</span><strong>${esc(v)} g</strong></div>`).join('')}
  <div class="goal-footnote">O consumo alimentar será habilitado em uma próxima etapa.</div></section></div>
  <div class="bottom-grid"><section class="panel compact-panel"><div class="panel-heading"><div><h2>Atividades da semana</h2><p>Frequência planejada</p></div><span class="subtle-icon">${icon('activity')}</span></div><div class="activity-summary"><div><span class="activity-number">${esc(p.strengthSessionsPerWeek)}</span><span>Musculação / semana</span></div><div><span class="activity-number">${esc(p.cardioSessionsPerWeek)}</span><span>Cardio / semana</span></div></div><p class="muted small">O registro de sessões será adicionado em uma próxima etapa.</p></section>
  <section class="panel compact-panel"><div class="panel-heading"><div><h2>Última medida abdominal</h2><p>Referência inicial do perfil</p></div><span class="subtle-icon">${icon('target')}</span></div><div class="big-measure">${esc(p.startingWaistCm)}<small> cm</small></div><p class="muted small">Registre novas medidas em uma etapa futura.</p></section></div>
  <div class="disclaimer"><span class="status-dot"></span> Seus dados ficam salvos só neste aparelho e funcionam offline. <button data-action="settings">Editar metas</button></div>`
}
function weightPage() {
  const list = byDateDesc(), ed = state.editId !== null ? data.weights.find(w => w.id === state.editId) : null
  chartEntries = [...list].reverse()
  return `<div class="page-stack"><div class="page-heading"><div><div class="eyebrow">ACOMPANHAMENTO</div><h1>Evolução do peso</h1><p>Registre seu peso e acompanhe a tendência ao longo do tempo.</p></div><button class="primary-btn" data-action="new-weight">${icon('plus', 17)} Novo registro</button></div>
  <section class="panel"><div class="panel-heading"><div><h2>Histórico de peso</h2><p>Visualização dos registros salvos</p></div><span class="tiny-tag">${list.length} registros</span></div>${chartHTML(chartEntries, 'chart')}</section>
  <div class="two-col"><section class="panel" id="weight-form"><div class="panel-heading"><div><h2>${ed ? 'Editar registro' : 'Adicionar peso'}</h2><p>Os dados ficam armazenados no dispositivo.</p></div>${ed ? `<button class="icon-btn" data-action="cancel-edit" aria-label="Cancelar edição">${icon('x', 17)}</button>` : ''}</div>
  <form data-form="weight" class="form-grid" novalidate><label>Peso (kg)<input name="weight" required type="text" inputmode="decimal" placeholder="Ex.: 98,50" value="${ed ? esc(String(ed.weightKg).replace('.', ',')) : ''}"/></label><label>Data<input name="date" required type="date" max="${today()}" value="${ed ? esc(ed.date) : today()}"/></label><label class="full">Observação <span class="muted">(opcional)</span><textarea name="note" rows="3" maxlength="300" placeholder="Como foi sua semana?">${ed ? esc(ed.note) : ''}</textarea></label><p class="form-error full" hidden></p><button class="primary-btn full">${ed ? 'Salvar alterações' : 'Salvar registro'}</button></form></section>
  <section class="panel"><div class="panel-heading"><div><h2>Registros</h2><p>Mais recentes primeiro</p></div></div>${list.length === 0 ? '<div class="empty-state">Nenhum peso registrado ainda.</div>' : `<div class="entry-list">${list.map(e => `<div class="entry-row"><div class="entry-date"><strong>${fmt(e.weightKg)} kg</strong><span>${esc(fmtDate(e.date))}</span>${e.note ? `<small>${esc(e.note)}</small>` : ''}</div><div class="entry-actions"><button class="icon-btn" data-action="edit" data-id="${e.id}" aria-label="Editar">${icon('pencil', 16)}</button><button class="icon-btn danger" data-action="del" data-id="${e.id}" aria-label="Excluir">${icon('trash', 16)}</button></div></div>`).join('')}</div>`}</section></div></div>`
}
const FIELDS = [['age', 'Idade'], ['heightCm', 'Altura (cm)'], ['startingWeightKg', 'Peso inicial (kg)'], ['startingWaistCm', 'Cintura inicial (cm)'], ['dailyCalories', 'Meta calórica diária (kcal)'], ['proteinG', 'Proteínas (g)'], ['carbsG', 'Carboidratos (g)'], ['fatG', 'Gorduras (g)'], ['strengthSessionsPerWeek', 'Musculação por semana'], ['cardioSessionsPerWeek', 'Cardio por semana']]
function settingsPage() {
  const p = data.profile
  return `<div class="page-stack"><div class="page-heading"><div><div class="eyebrow">PERSONALIZAÇÃO</div><h1>Configurações</h1><p>Gerencie seu perfil e suas metas iniciais.</p></div><button class="secondary-btn" data-action="back">Voltar ao dashboard</button></div>
  <section class="panel settings-panel"><form data-form="settings"><label class="settings-name">Nome do projeto<input name="name" value="${esc(p.name)}" required/></label><div class="settings-grid">${FIELDS.map(([k, l]) => `<label>${l}<input name="${k}" type="number" min="0" step="any" inputmode="decimal" value="${esc(p[k])}" required/></label>`).join('')}</div><p class="success-message" hidden></p><button class="primary-btn">Salvar configurações</button></form></section>
  <section class="panel settings-panel"><div class="panel-heading"><div><h2>Backup dos dados</h2><p>Seus dados ficam só neste aparelho</p></div></div><p class="backup-hint">Se você limpar os dados do navegador ou trocar de celular, os registros somem. Exporte um backup de vez em quando e guarde no Drive, e-mail ou WhatsApp.</p>
  <div class="backup-actions"><button type="button" class="primary-btn" data-action="export">Exportar backup</button><button type="button" class="secondary-btn" data-action="import">Restaurar backup</button><input type="file" id="import-file" accept="application/json,.json"/></div><p class="success-message" id="backup-msg" style="margin-top:14px" ${state.backupMsg ? '' : 'hidden'}>${esc(state.backupMsg)}</p></section></div>`
}
function comingSoon() {
  const ic = state.section === 'food' ? 'utensils' : state.section === 'activities' ? 'activity' : 'trend'
  return `<section class="coming-soon panel"><div class="coming-icon">${icon(ic, 24)}</div><div class="eyebrow">PRÓXIMA ETAPA</div><h1>${TITLES[state.section]}</h1><p>Esta área já está prevista na estrutura do BodyTrack, mas ainda não foi ativada para evitar funcionalidades incompletas ou dados fictícios.</p><button class="secondary-btn" data-action="nav" data-id="dashboard">Voltar ao dashboard</button></section>`
}

/* ---------- render ---------- */
function render() {
  const page = state.settings ? settingsPage() : state.section === 'progress' ? weightPage() : state.section === 'dashboard' ? dashboardPage() : comingSoon()
  const crumb = state.settings ? 'Configurações' : TITLES[state.section]
  $('#app').innerHTML = `<div class="app-shell">${state.menu ? '<button class="scrim" data-action="menu-close" aria-label="Fechar menu"></button>' : ''}
  <aside class="sidebar ${state.menu ? 'sidebar-open' : ''}"><div class="brand"><div class="brand-mark">${icon('activity', 20)}</div><span>body<span class="lime">track</span></span><button class="mobile-close" data-action="menu-close" aria-label="Fechar">${icon('x', 19)}</button></div><div class="nav-caption">MENU PRINCIPAL</div>
  <nav>${NAV.map(n => `<button class="nav-item ${state.section === n.id && !state.settings ? 'active' : ''}" data-action="nav" data-id="${n.id}">${icon(n.icon)}<span>${n.label}</span>${state.section === n.id && !state.settings ? '<i></i>' : ''}</button>`).join('')}</nav>
  <div class="sidebar-bottom"><div class="nav-caption">PREFERÊNCIAS</div><button class="nav-item ${state.settings ? 'active' : ''}" data-action="settings">${icon('settings')}<span>Configurações</span></button><div class="local-note"><span class="status-dot"></span> Dados salvos neste dispositivo</div></div></aside>
  <main class="main-area"><header class="topbar"><button class="mobile-menu" data-action="menu-open" aria-label="Abrir menu">${icon('menu', 24)}</button><div class="breadcrumb">BodyTrack <span>/</span> ${crumb}</div><button class="top-settings" data-action="settings" aria-label="Configurações">${icon('settings', 19)}</button></header>
  <div class="content">${page}</div>
  <nav class="mobile-bottom-nav" aria-label="Navegação principal">${NAV.map(n => `<button class="${state.section === n.id && !state.settings ? 'selected' : ''}" data-action="nav" data-id="${n.id}">${icon(n.icon)}<span>${n.short}</span></button>`).join('')}</nav></main></div>`
  drawChart()
}
function go(section) { state.section = section; state.settings = false; state.menu = false; state.editId = null; render(); window.scrollTo(0, 0) }
function focusForm() { const f = $('#weight-form'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' }) }

/* ---------- backup ---------- */
async function exportBackup() {
  const out = { app: 'bodytrack', version: 1, exportedAt: new Date().toISOString(), profile: { id: 'main', ...data.profile }, weights: data.weights.map(({ id, ...w }) => w) }
  const name = `bodytrack-backup-${today()}.json`
  const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' })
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
  const bad = () => new Error('O arquivo não é um backup válido do BodyTrack.')
  let b; try { b = JSON.parse(text) } catch (e) { throw bad() }
  if (!b || b.app !== 'bodytrack' || !Array.isArray(b.weights)) throw bad()
  const weights = b.weights.map(w => {
    if (!w || typeof w.weightKg !== 'number' || !isFinite(w.weightKg) || typeof w.date !== 'string' || isNaN(Date.parse(w.date))) throw new Error('Backup contém registros de peso inválidos.')
    return { weightKg: w.weightKg, date: w.date.slice(0, 10), note: typeof w.note === 'string' ? w.note : '', createdAt: typeof w.createdAt === 'string' ? w.createdAt : new Date().toISOString() }
  })
  let profile = null
  if (b.profile) { const { id, ...rest } = b.profile; profile = { ...DEFAULT_PROFILE, ...rest } }
  return { weights, profile }
}

/* ---------- eventos ---------- */
document.addEventListener('click', async ev => {
  const pt = ev.target.closest('[data-pt]')
  if (pt) { const e = chartEntries[+pt.dataset.pt], r = $('.chart-readout'); if (e && r) r.textContent = `${fmtDate(e.date)} — ${fmt(e.weightKg)} kg`; return }
  const el = ev.target.closest('[data-action]'); if (!el) return
  const id = Number(el.dataset.id)
  switch (el.dataset.action) {
    case 'nav': go(el.dataset.id); break
    case 'settings': state.settings = true; state.menu = false; render(); window.scrollTo(0, 0); break
    case 'back': go('dashboard'); break
    case 'menu-open': state.menu = true; render(); break
    case 'menu-close': state.menu = false; render(); break
    case 'new-weight': state.editId = null; render(); focusForm(); break
    case 'cancel-edit': state.editId = null; render(); break
    case 'edit': state.editId = id; render(); focusForm(); break
    case 'del':
      if (confirm('Excluir este registro de peso?')) { data.weights = data.weights.filter(w => w.id !== id); save(); if (state.editId === id) state.editId = null; render() }
      break
    case 'export': { const n = await exportBackup(); const m = $('#backup-msg'); m.textContent = 'Backup gerado: ' + n; m.hidden = false; break }
    case 'import': $('#import-file').click(); break
  }
})
document.addEventListener('submit', ev => {
  ev.preventDefault()
  const form = ev.target, kind = form.dataset.form
  if (kind === 'weight') {
    const err = $('.form-error', form), v = Number(form.weight.value.trim().replace(',', '.')), d = form.date.value
    const fail = m => { err.textContent = m; err.hidden = false }
    if (!isFinite(v) || form.weight.value.trim() === '' || v < 20 || v > 500) return fail('Informe um peso entre 20 e 500 kg.')
    if (!d || isNaN(Date.parse(d))) return fail('Informe uma data válida.')
    const note = form.note.value.trim()
    if (state.editId !== null) {
      const e = data.weights.find(w => w.id === state.editId)
      if (!e) return fail('Este registro não existe mais.')
      Object.assign(e, { weightKg: v, date: d, note })
    } else data.weights.push({ id: data.nextId++, weightKg: v, date: d, note, createdAt: new Date().toISOString() })
    if (!save()) return
    state.editId = null; render()
  } else if (kind === 'settings') {
    const msg = $('.success-message', form), next = { ...data.profile, name: form.name.value.trim() }
    for (const [k] of FIELDS) next[k] = Number(form[k].value)
    const bad = !next.name || FIELDS.some(([k]) => !isFinite(next[k]) || next[k] < 0) || next.heightCm <= 0 || next.dailyCalories <= 0
    msg.hidden = false
    if (bad) { msg.style.color = '#ff9b91'; msg.textContent = 'Confira os campos: use valores numéricos positivos.'; return }
    data.profile = next
    msg.style.color = ''; msg.textContent = save() ? 'Configurações salvas neste dispositivo.' : 'Não foi possível salvar.'
  }
})
document.addEventListener('change', async ev => {
  if (ev.target.id !== 'import-file') return
  const f = ev.target.files[0]; ev.target.value = ''; if (!f) return
  try {
    const b = parseBackup(await f.text())
    if (!confirm(`Restaurar backup com ${b.weights.length} registros de peso? Os dados atuais serão substituídos.`)) return
    data.weights = b.weights.map((w, i) => ({ id: i + 1, ...w })); data.nextId = b.weights.length + 1
    if (b.profile) data.profile = b.profile
    save(); state.backupMsg = 'Backup restaurado com sucesso.'
  } catch (e) { state.backupMsg = e.message || 'Não foi possível restaurar o backup.' }
  render()
})
let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(drawChart, 150) })

/* ---------- início ---------- */
render()
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}))
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {})
