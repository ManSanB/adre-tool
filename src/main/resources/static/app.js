/* Prototipo ADR-E: Definición (tarjetas + editor), Visualización (grafo + estadísticas), Consultas. */
const PALETTE = ['#4f46e5', '#ea580c', '#0891b2', '#059669', '#db2777', '#7c3aed', '#475569', '#a16207'];
const state = {
  tree: [], flat: {}, roots: [], statuses: [], purposes: [],
  decisions: [], editorOpen: false, editingId: null,
  network: null, selectedId: null, queryResults: [],
};

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- Taxonomía jerárquica ---------- */
function indexTaxonomy(nodes, parentPath = [], root = null, level = 0) {
  nodes.forEach((n) => {
    const path = [...parentPath, n.name];
    const r = root || n.id;
    state.flat[n.id] = { id: n.id, name: n.name, description: n.description, path, root: r, level };
    indexTaxonomy(n.children || [], path, r, level + 1);
  });
}
const catName = (id) => (state.flat[id] || {}).name || id;
const catPath = (id) => ((state.flat[id] || {}).path || [id]).join(' › ');
const catColor = (id) => {
  const root = (state.flat[id] || {}).root || id;
  return PALETTE[Math.max(0, state.roots.indexOf(root)) % PALETTE.length];
};
const sortedCats = (d) => [d.primaryDomain, d.category, d.subcategory].filter(Boolean);

async function api(path, opts) {
  const r = await fetch('/api' + path, opts);
  if (!r.ok) {
    let msg = r.statusText;
    try { msg = (await r.json()).message || msg; } catch (e) { /* sin cuerpo */ }
    throw new Error(msg);
  }
  return r.status === 204 ? null : r.json();
}

function toast(msg, isError) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = isError ? 'error' : '';
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), 4000);
}

function fillSelect(sel, pairs) {
  $(sel).innerHTML = pairs.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
}

/* ---------- Inicio ---------- */
async function init() {
  [state.tree, state.statuses, state.purposes] =
    await Promise.all([api('/taxonomy'), api('/statuses'), api('/purposes')]);
  state.roots = state.tree.map((n) => n.id);
  indexTaxonomy(state.tree);

  fillSelect('#f-status', state.statuses.map((s) => [s, s]));
  fillSelect('#q-status', [['', 'Todos'], ...state.statuses.map((s) => [s, s])]);
  fillSelect('#q-category', [['', 'Todas'],
    ...Object.values(state.flat).map((n) => [n.id, '\u00A0\u00A0\u00A0'.repeat(n.level) + n.name])]);
  $('#f-purposes').innerHTML = state.purposes.map((p) =>
    `<label class="check"><input type="checkbox" value="${esc(p)}"> ${esc(p)}</label>`).join('');

  document.querySelectorAll('.tab-btn').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  document.querySelectorAll('.sub-btn').forEach((b) => b.addEventListener('click', () => selectSub(b.dataset.sub)));
  $('#btn-new').addEventListener('click', newDecision);
  $('#btn-save').addEventListener('click', saveForm);
  $('#btn-delete').addEventListener('click', removeCurrent);
  $('#btn-close').addEventListener('click', closeEditor);
  initEadt();
  initPopups();
  $('#q-go').addEventListener('click', runQuery);
  $('#q-text').addEventListener('keydown', (e) => { if (e.key === 'Enter') runQuery(); });

  await refreshAll();
}

async function refreshAll() {
  state.decisions = await api('/decisions');
  renderCards();
  renderDashboard(await api('/stats'));
}

function showTab(name) {
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === 'tab-' + name));
  if (name === 'def') renderCards();
  if (name === 'vis') loadVis();
  if (name === 'qry') runQuery();
}

/* ---------- Dashboard lateral ---------- */
const STATUS_COLOR = { Propuesta: '#f59e0b', Adoptada: '#10b981', Rechazada: '#f43f5e', Reemplazada: '#94a3b8' };

/** Una decisión tiene la explicabilidad completa si tiene What-if, Who, Where, When y al menos un propósito. */
function isExplained(d) {
  return [d.whatIf, d.whoAffected, d.whereApplies, d.whenDecided].every((v) => v && v.trim()) &&
    (d.purposes || []).length > 0;
}

function plural(n, one, many) { return n === 1 ? one : many; }

function renderDashboard(s) {
  const total = s.total;
  const complete = state.decisions.filter(isExplained).length;
  const pct = total ? Math.round((complete / total) * 100) : 0;
  const C = 2 * Math.PI * 34;
  const gaugeText = total
    ? `${complete} de ${total} ${plural(total, 'decisión tiene', 'decisiones tienen')} los campos completos`
    : 'Aún no hay decisiones registradas';

  const statuses = Object.entries(s.byStatus).filter(([, v]) => v > 0);
  const stack = statuses.map(([k, v]) =>
    `<i style="width:${(v / total) * 100}%; background:${STATUS_COLOR[k] || '#fff'}"></i>`).join('');
  const legend = statuses.map(([k, v]) =>
    `<span><i style="background:${STATUS_COLOR[k] || '#fff'}"></i>${v} ${esc(k.toLowerCase())}${v === 1 ? '' : 's'}</span>`).join('');

  const cats = Object.entries(s.byCategory).map(([k, v]) => `
    <button class="cat-row ${v === 0 ? 'zero' : ''}" onclick="goQuery({category:'${esc(k)}'})" title="Ver decisiones de esta categoría">
      <span class="nm"><i style="background:${catColor(k)}"></i>${esc(catName(k))}</span><b>${v}</b>
    </button>`).join('');

  const alerts = [];
  if (s.isolated > 0) {
    alerts.push(`<button class="alert" onclick="showTab('vis')"><i style="background:#ea580c"></i>${s.isolated} ${plural(s.isolated, 'decisión sin relaciones', 'decisiones sin relaciones')}</button>`);
  }
  const proposals = s.byStatus['Propuesta'] || 0;
  if (proposals > 0) {
    alerts.push(`<button class="alert" onclick="goQuery({status:'Propuesta'})"><i style="background:#4f46e5"></i>${proposals} ${plural(proposals, 'propuesta por revisar', 'propuestas por revisar')}</button>`);
  }
  if (!alerts.length) alerts.push('<div class="alert ok"><i style="background:#059669"></i>Todo al día</div>');

  $('#dash').innerHTML = `
    <div class="gauge">
      <div class="ring">
        <svg viewBox="0 0 84 84" aria-hidden="true">
          <circle class="trk" cx="42" cy="42" r="34"/>
          <circle class="val" cx="42" cy="42" r="34" transform="rotate(-90 42 42)"
                  stroke-dasharray="${((pct / 100) * C).toFixed(1)} ${C.toFixed(1)}"/>
        </svg>
        <span>${pct}%</span>
      </div>
      <div><p class="g-t">Explicabilidad</p><p class="g-s">${esc(gaugeText)}</p></div>
    </div>
    <div>
      <p class="side-h">Estado</p>
      <div class="stack">${stack}</div>
      <div class="legend">${legend}</div>
    </div>
    <div>
      <p class="side-h">Dominios</p>
      ${cats}
    </div>
    <div class="alerts">${alerts.join('')}</div>`;
}

/** Atajos del dashboard: abre Consultas con un filtro aplicado. */
function goQuery({ category = '', status = '' } = {}) {
  $('#q-text').value = '';
  $('#q-category').value = category;
  $('#q-status').value = status;
  ['#q-facet','#q-perspective','#q-impact'].forEach(x=>$(x).value='');
  showTab('qry');
}

function newDecision() {
  showTab('def');
  openEditor(null);
}

/* ---------- Definición: tarjetas ---------- */
function renderCards() {
  const addSel = state.editorOpen && state.editingId === null ? 'sel' : '';
  const cards = state.decisions.map((d) => {
    const cats = sortedCats(d);
    const shown = cats.slice(0, 2).map((c) => `<span class="tag">${esc(catName(c))}</span>`).join('');
    const more = cats.length > 2 ? `<span class="tag">+${cats.length - 2}</span>` : '';
    const sel = state.editorOpen && state.editingId === d.id ? 'sel' : '';
    return `<button class="card ${sel}" style="--cat:${catColor(cats[0])}" onclick="openEditor(${d.id})">
      <span class="code">${esc(d.code)}</span>
      <span class="t">${esc(d.title)}</span>
      ${shown}${more}<span class="tag">${esc(d.status)}</span>
    </button>`;
  }).join('');
  $('#cards').innerHTML =
    `<button class="add-card ${addSel}" onclick="openEditor(null)" title="Nueva decisión" aria-label="Nueva decisión">+</button>${cards}`;
}

/* ---------- Definición: editor ---------- */
function selectSub(name) {
  document.querySelectorAll('.sub-btn').forEach((b) => b.classList.toggle('active', b.dataset.sub === name));
  document.querySelectorAll('.subpanel').forEach((p) => p.classList.toggle('active', p.id === 'sub-' + name));
}

function fillRelated(selected) {
  const opts = state.decisions.filter((d) => d.id !== state.editingId);
  $('#f-related').innerHTML = opts.map((d) =>
    `<option value="${d.id}" ${selected.includes(d.id) ? 'selected' : ''}>${esc(d.code)} · ${esc(d.title)}</option>`).join('');
}

/** Abre el editor. id = null crea una decisión nueva; si no, trae los datos desde la base de datos. */
async function openEditor(id) {
  let d = null;
  try {
    if (id !== null) d = await api('/decisions/' + id);
  } catch (e) {
    toast(e.message, true);
    return;
  }
  state.editorOpen = true;
  state.editingId = id;
  fillRelated(d ? d.related : []);

  $('#form-title').textContent = d ? 'Editar decisión' : 'Nueva decisión';
  const badge = $('#code-badge');
  badge.hidden = !d;
  badge.textContent = d ? d.code : '';
  $('#f-title').value = d ? d.title : '';
  $('#f-title').readOnly = !!d;
  $('#title-hint').textContent = d ? 'El título no se puede modificar una vez creada la decisión.' : 'Nombre breve de la decisión (no se podrá cambiar después).';
  $('#f-status').value = d ? d.status : state.statuses[0];
  $('#f-context').value = d ? d.context : '';
  $('#f-decision').value = d ? d.decision : '';
  $('#f-alternatives').value = d ? d.alternatives || '' : '';

  $('#f-justification').value = d ? d.justification : '';
  $('#f-whatif').value = d ? d.whatIf || '' : '';
  $('#f-who').value = d ? d.whoAffected || '' : '';
  $('#f-where').value = d ? d.whereApplies || '' : '';
  $('#f-when').value = d ? d.whenDecided || '' : '';
  document.querySelectorAll('#f-purposes input').forEach((i) => (i.checked = !!d && d.purposes.includes(i.value)));

  loadEadt(d);
  refreshPopupSummaries();
  $('#btn-delete').hidden = !d;
  $('#btn-save').textContent = d ? 'Guardar cambios' : 'Crear decisión';
  $('#editor').hidden = false;
  $('#editor-empty').hidden = true;
  selectSub('id');
  renderCards();
}

function closeEditor() {
  state.editorOpen = false;
  state.editingId = null;
  $('#editor').hidden = true;
  $('#editor-empty').hidden = false;
  renderCards();
}

function formData() {
  return {
    title: $('#f-title').value.trim(),
    ...eadtData(),
    status: $('#f-status').value,
    context: $('#f-context').value.trim(),
    decision: $('#f-decision').value.trim(),
    alternatives: $('#f-alternatives').value.trim(),
    consequences: "",
    justification: $('#f-justification').value.trim(),
    whatIf: $('#f-whatif').value.trim(),
    whoAffected: $('#f-who').value.trim(),
    whereApplies: $('#f-where').value.trim(),
    whenDecided: $('#f-when').value.trim(),
    purposes: [...document.querySelectorAll('#f-purposes input:checked')].map((i) => i.value),
    related: [...$('#f-related').selectedOptions].map((o) => Number(o.value)),
  };
}

async function saveForm() {
  const editing = state.editingId;
  try {
    const saved = await api(editing !== null ? `/decisions/${editing}` : '/decisions', {
      method: editing !== null ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData()),
    });
    toast(editing !== null ? 'Cambios guardados.' : `Decisión ${saved.code} creada.`);
    await refreshAll();
    await openEditor(saved.id);
  } catch (e) {
    toast(e.message, true);
  }
}

async function removeCurrent() {
  const id = state.editingId;
  if (id === null || !confirm('¿Eliminar esta decisión? Esta acción no se puede deshacer.')) return;
  try {
    await api(`/decisions/${id}`, { method: 'DELETE' });
    toast('Decisión eliminada.');
    closeEditor();
    await refreshAll();
  } catch (e) {
    toast(e.message, true);
  }
}

/* EADT v0.2 */
const FACETS={F1:'Atributos de calidad',F2:'Económicas y financieras',F3:'Organizacionales y de gobernanza',F4:'Negocio y estratégicas',F5:'Operacionales y de ciclo de vida'};
const PERSPECTIVES={P1:'Negocio y estratégica',P2:'Organizacional y gobernanza',P3:'Arquitectura del sistema',P4:'Tecnología e implementación',P5:'Operaciones y evolución'};
const IMPACTS={K1:'Comportamiento en ejecución',K2:'Impacto operacional',K3:'Impacto financiero',K4:'Impacto organizacional',K5:'Impacto en el negocio',K6:'Impacto evolutivo'};
const pairs=o=>Object.entries(o).map(([k,v])=>[k,`${k} · ${v}`]);
function checks(sel, opts, selected=[]){$(sel).innerHTML=opts.map(([k,v])=>`<label class="check"><input type="checkbox" value="${esc(k)}" ${selected.includes(k)?'checked':''}>${esc(v)}</label>`).join('');}
const checked=sel=>[...$(sel).querySelectorAll('input:checked')].map(x=>x.value);
function categories(value='',sub=''){const domain=$('#f-domain').value;const root=state.tree.find(x=>x.id===domain);fillSelect('#f-category',[['','Seleccionar'],...(root?.children||[]).map(x=>[x.id,x.name])]);$('#f-category').value=value||'';subcategories(sub);const old=checked('#f-secondary');checks('#f-secondary',state.tree.filter(x=>x.id!==domain).map(x=>[x.id,x.name]),old);}
function subcategories(value=''){const category=$('#f-category').value;const n=state.tree.flatMap(x=>x.children||[]).find(x=>x.id===category);fillSelect('#f-subcategory',[['','No asignada'],...(n?.children||[]).map(x=>[x.id,x.name])]);$('#f-subcategory').value=value||'';}
function addImpact(k={}){const row=document.createElement('div');row.className='impact-row';row.innerHTML=`<select aria-label="Clase">${pairs(IMPACTS).map(([id,n])=>`<option value="${id}">${esc(n)}</option>`).join('')}</select><select aria-label="Tipo"><option>Prevista</option><option>Observada</option></select><textarea aria-label="Descripción" placeholder="Describe el efecto y su evidencia"></textarea><button type="button">Quitar</button>`;const [kind,timing,desc,del]=row.children;kind.value=k.kind||'K1';timing.value=k.timing||'Prevista';desc.value=k.description||'';del.onclick=()=>row.remove();$('#impact-rows').append(row);}
function initEadt(){fillSelect('#f-domain',[['','Seleccionar'],...state.tree.map(x=>[x.id,x.name])]);$('#f-domain').onchange=()=>categories();$('#f-category').onchange=()=>subcategories();$('#add-impact').onclick=()=>addImpact();$('#fit-graph').onclick=()=>state.network?.fit({animation:true});for(const [id,opts] of [['#q-facet',FACETS],['#q-perspective',PERSPECTIVES],['#q-impact',IMPACTS]])fillSelect(id,[['','Todos'],...pairs(opts)]);}
function loadEadt(d){$('#f-domain').value=d?.primaryDomain||'';categories(d?.category,d?.subcategory);checks('#f-secondary',state.tree.filter(x=>x.id!==d?.primaryDomain).map(x=>[x.id,x.name]),d?.secondaryDomains||[]);checks('#f-facets',pairs(FACETS),d?.facets||[]);checks('#f-perspectives',pairs(PERSPECTIVES),d?.perspectives||[]);for(const [id,k] of [['#f-secondary-evidence','secondaryEvidence'],['#f-evidence','evidence'],['#f-provenance','provenance'],['#f-ambiguity','ambiguity']])$(id).value=d?.[k]||'';$('#impact-rows').innerHTML='';(d?.impacts||[]).forEach(addImpact);}
function eadtData(){return {primaryDomain:$('#f-domain').value,category:$('#f-category').value,subcategory:$('#f-subcategory').value,secondaryDomains:checked('#f-secondary'),secondaryEvidence:$('#f-secondary-evidence').value,facets:checked('#f-facets'),perspectives:checked('#f-perspectives'),evidence:$('#f-evidence').value,provenance:$('#f-provenance').value,ambiguity:$('#f-ambiguity').value,impacts:[...document.querySelectorAll('.impact-row')].map(r=>({kind:r.children[0].value,timing:r.children[1].value,description:r.children[2].value}))};}
/* ---------- Panel What / Why / How ---------- */
function wwhHtml(d) {
  const extra = [
    ['What-if', d.whatIf], ['Who', d.whoAffected], ['Where', d.whereApplies], ['When', d.whenDecided],
    ['Dominios secundarios', (d.secondaryDomains || []).join(', ')], ['Justificación secundaria',d.secondaryEvidence], ['Facetas',(d.facets||[]).map(x=>FACETS[x]||x).join(', ')], ['Perspectivas',(d.perspectives||[]).map(x=>PERSPECTIVES[x]||x).join(', ')], ['Evidencia',d.evidence], ['Procedencia',d.provenance], ['Ambigüedad',d.ambiguity], ['Propósito', (d.purposes || []).slice().sort().join(', ')],
  ].filter(([, v]) => v);
  const cats = sortedCats(d).map((c) => `<span class="tag" title="${esc(catPath(c))}">${esc(catName(c))}</span>`).join('');
  return `
    <div class="head">${esc(d.code)} · ${esc(d.title)}</div>
    <div>${cats}<span class="tag">${esc(d.status)}</span></div>
    <h3>What · qué se decidió</h3><p>${esc(d.decision)}</p>
    <h3>Why · por qué</h3><p>${esc(d.context)}\n\n${esc(d.justification)}</p>
    <h3>How · alternativas y consecuencias</h3><p>${esc(d.alternatives || 'Sin alternativas registradas.')}\n\n${esc((d.impacts||[]).map(k=>`${k.kind} · ${k.timing}: ${k.description}`).join('\n') || 'Sin consecuencias registradas.')}</p>
    ${extra.map(([k, v]) => `<h3>${esc(k)}</h3><p>${esc(v)}</p>`).join('')}
    <div class="actions" style="margin-top:14px">
      <button onclick="openInDefinition(${d.id})">Abrir en Definición</button>
    </div>`;
}

async function openInDefinition(id) {
  showTab('def');
  await openEditor(id);
}

/* ---------- Visualización ---------- */
async function loadVis() {
  try {
    const [graph, stats] = await Promise.all([api('/graph'), api('/stats')]);
    drawGraph(graph);
    renderStats(stats);
  } catch (e) {
    toast(e.message, true);
  }
}

function selectInPanel(id) {
  state.selectedId = id;
  const d = state.decisions.find((x) => x.id === id);
  $('#vis-panel').innerHTML = d ? wwhHtml(d) : '<p class="hint">Selecciona un nodo.</p>';
}

function drawGraph(g) {
  if (typeof vis === 'undefined') {
    $('#graph').innerHTML = '<p class="empty" style="padding:16px">No se pudo cargar la librería del grafo (se necesita conexión a internet).</p>';
    return;
  }
  const nodes = new vis.DataSet(g.nodes.map((n) => {
    const color = catColor(n.root);
    return {
      id: n.id,
      label: `${n.code}\n${n.title.length > 28 ? n.title.slice(0, 27) + '…' : n.title}`,
      shape: 'box', margin: 8,
      color: { background: color, border: color, highlight: { background: color, border: '#b7791f' } },
      font: { color: '#ffffff', size: 13 },
      borderWidth: 2, borderWidthSelected: 4,
    };
  }));
  const edges = new vis.DataSet(g.edges.map((e) => ({ from: e.from, to: e.to, arrows: 'to' })));
  if (state.network) state.network.destroy();
  state.network = new vis.Network($('#graph'), { nodes, edges }, {
    physics: { solver: 'forceAtlas2Based', stabilization: { iterations: 150 } },
    edges: { color: '#8a99a6', smooth: { type: 'dynamic' } },
    interaction: { hover: true },
  });
  //state.network.once('stabilizationIterationsDone', () => state.network.fit({animation:false}));
  //state.network.fit({animation:false});
  //Arreglo del autoajuste

  // Autoajuste del grafo
  const network = state.network;
  let resizeTimer;

  function autoFitGraph() {
      const container = $('#graph');

      if (state.network !== network ||
          container.clientWidth === 0 ||
          container.clientHeight === 0) {
          return;
      }

      network.fit({
          animation: false
      });
  }

  // Ajuste inicial al mostrar el grafo
  requestAnimationFrame(autoFitGraph);

  // Ajuste al terminar las iteraciones iniciales
  network.once('stabilizationIterationsDone', autoFitGraph);

  // Ajuste al finalizar la estabilización
  network.once('stabilized', autoFitGraph);

  // Ajuste al cambiar las dimensiones del área visible
  network.on('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(autoFitGraph, 200);
  });
  
  state.network.on('click', (p) => { if (p.nodes.length) selectInPanel(p.nodes[0]); });
}

function renderStats(s) {
  const max = Math.max(1, ...Object.values(s.byCategory));
  const bars = Object.entries(s.byCategory).map(([k, v]) => `
    <div class="bar"><span>${esc(catName(k))}</span>
      <div class="track"><div class="fill" style="width:${(v / max) * 100}%; --c:${catColor(k)}"></div></div><b>${v}</b></div>`).join('');
  const status = Object.entries(s.byStatus).map(([k, v]) => `<span><b>${v}</b> ${esc(k.toLowerCase())}</span>`).join('');
  $('#stats').innerHTML = `
    <div class="bars">
      <div class="stat-row"><span><b>${s.total}</b> decisiones</span><span><b>${s.relations}</b> relaciones</span><span><b>${s.isolated}</b> aisladas</span></div>
      <div class="stat-row">${status}</div>
      <span class="hint">Decisiones por dominio primario (una decisión cuenta una vez).</span>
      ${bars}
    </div>`;
}

/* ---------- Consultas ---------- */
async function runQuery() {
  const p = new URLSearchParams({
    facet: $('#q-facet').value, perspective: $('#q-perspective').value, impact: $('#q-impact').value, q: $('#q-text').value, category: $('#q-category').value, status: $('#q-status').value,
  });
  try {
    state.queryResults = await api('/decisions?' + p);
  } catch (e) {
    toast(e.message, true);
    return;
  }
  const list = state.queryResults;
  if (!list.length) {
    $('#q-results').innerHTML = '<p class="empty">Ninguna decisión coincide con la consulta. Prueba con menos filtros.</p>';
    return;
  }
  $('#q-results').innerHTML = `<table><thead><tr><th>ID</th><th>Título</th><th>Categorías</th><th>Estado</th></tr></thead><tbody>` +
    list.map((d) => `<tr data-id="${d.id}" class="${d.id === state.selectedId ? 'sel' : ''}">
      <td>${esc(d.code)}</td><td>${esc(d.title)}</td>
      <td>${sortedCats(d).map((c) => `<span class="tag">${esc(catName(c))}</span>`).join('')}</td>
      <td>${esc(d.status)}</td></tr>`).join('') + '</tbody></table>';
  document.querySelectorAll('#q-results tbody tr').forEach((tr) =>
    tr.addEventListener('click', () => showQueryResult(Number(tr.dataset.id))));
}

function showQueryResult(id) {
  state.selectedId = id;
  const d = state.queryResults.find((x) => x.id === id);
  $('#q-panel').innerHTML = d ? wwhHtml(d) : '';
  document.querySelectorAll('#q-results tbody tr').forEach((tr) => tr.classList.toggle('sel', Number(tr.dataset.id) === id));
}


/* ---------- Ventanas emergentes de selección ---------- */
function popupSnapshot() {
  return { eadt: eadtData(), status: $('#f-status').value,
    related: [...$('#f-related').selectedOptions].map(o=>o.value),
    purposes: checked('#f-purposes') };
}
function restorePopup(snap) {
  loadEadt(snap.eadt);
  $('#f-status').value = snap.status;
  [...$('#f-related').options].forEach(o=>o.selected=snap.related.includes(o.value));
  $('#f-purposes').querySelectorAll('input').forEach(i=>i.checked=snap.purposes.includes(i.value));
}
function refreshPopupSummaries() {
  const d=eadtData();
  const name=id=>id ? catName(id) : '';
  const chips=(key, values)=>{
    const el=$('#summary-'+key);
    el.replaceChildren();
    const list=values.filter(Boolean);
    if(!list.length){const span=document.createElement('span');span.className='hint';span.textContent='Sin asignar';el.append(span);return;}
    list.forEach(v=>{const span=document.createElement('span');span.className='chip';span.textContent=v;el.append(span);});
  };
  chips('domain',[name(d.primaryDomain)]);
  chips('category',[name(d.category)]);
  chips('subcategory',[name(d.subcategory)]);
  chips('secondary',d.secondaryDomains.map(name));
  chips('facets',[...d.facets.map(x=>`${x} · ${FACETS[x]||x}`),...d.perspectives.map(x=>`${x} · ${PERSPECTIVES[x]||x}`)]);
  chips('impacts',d.impacts.map(x=>`${x.kind} · ${x.timing}: ${x.description||'Sin descripción'}`));
  chips('related',[...$('#f-related').selectedOptions].map(o=>o.textContent));
  chips('purposes',checked('#f-purposes'));
  chips('status',[$('#f-status').value]);
}
function initPopups() {
  document.querySelectorAll('[data-popup]').forEach(button=>{
    const key=button.dataset.popup, dialog=$('#popup-'+key);
    let snapshot=null;
    button.addEventListener('click',()=>{
      if((key==='category'&&!$('#f-domain').value)||(key==='subcategory'&&!$('#f-category').value)){
        toast('Selecciona primero '+(key==='category'?'el dominio primario.':'la categoría.'),true);return;
      }
      snapshot=popupSnapshot();
      dialog.showModal();
    });
    dialog.querySelector('[data-accept]').addEventListener('click',()=>{
      snapshot=null;dialog.close();refreshPopupSummaries();
    });
    const cancel=()=>{if(snapshot)restorePopup(snapshot);snapshot=null;dialog.close();refreshPopupSummaries();};
    dialog.querySelector('[data-cancel]').addEventListener('click',cancel);
    dialog.addEventListener('cancel',e=>{e.preventDefault();cancel();});
  });
}

init().catch((e) => toast('Error al iniciar: ' + e.message, true));
