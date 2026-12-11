// TaskFlow frontend - talks to the Express REST API with fetch()
const $ = s => document.querySelector(s);
const modal = $('#modal'), form = $('#form');
let tasks = [], editingId = null;

// Escape user text before putting it in innerHTML (prevents XSS)
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function api(url, method = 'GET', body) {
  const res = await fetch(url, {
    method, headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  if (res.status === 204) return null;
  const data = await res.json();
  if (!res.ok) throw new Error((data.errors || ['Request failed']).join(', '));
  return data;
}

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2000);
}

async function load() {
  const p = new URLSearchParams();
  if ($('#search').value) p.set('q', $('#search').value);
  if ($('#fprio').value) p.set('priority', $('#fprio').value);
  const [list, stats] = await Promise.all([api('/api/tasks?' + p), api('/api/stats')]);
  tasks = list;
  render(stats);
}

function render(stats) {
  $('#stats').innerHTML = [
    ['Total', stats.total], ['To do', stats.todo], ['In progress', stats.doing],
    ['Done', stats.done], ['Overdue', stats.overdue]
  ].map(([l, n]) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`).join('');

  ['todo', 'doing', 'done'].forEach(st => {
    const list = tasks.filter(t => t.status === st);
    $('#c-' + st).textContent = list.length;
    $('#l-' + st).innerHTML = list.map(card).join('') || '<p style="color:var(--mu);text-align:center">Drop tasks here</p>';
  });
}

function card(t) {
  const late = t.due_date && t.status !== 'done' && t.due_date < new Date().toISOString().slice(0, 10);
  return `<div class="task ${t.priority}" draggable="true" data-id="${t.id}">
    <h4>${esc(t.title)}</h4>${t.description ? `<p>${esc(t.description)}</p>` : ''}
    <div class="meta">
      <span class="badge">${t.priority}</span>
      <span class="${late ? 'overdue' : ''}">${t.due_date ? '📅 ' + esc(t.due_date) : ''}</span>
      <span class="tools"><button data-edit="${t.id}">✏️</button><button data-del="${t.id}">🗑️</button></span>
    </div></div>`;
}

// ----- Drag & drop between columns -----
document.addEventListener('dragstart', e => {
  const c = e.target.closest?.('.task'); if (!c) return;
  e.dataTransfer.setData('text/plain', c.dataset.id); c.classList.add('dragging');
});
document.addEventListener('dragend', e => e.target.classList?.remove('dragging'));
document.querySelectorAll('.col').forEach(col => {
  col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('over'); });
  col.addEventListener('dragleave', () => col.classList.remove('over'));
  col.addEventListener('drop', async e => {
    e.preventDefault(); col.classList.remove('over');
    const id = e.dataTransfer.getData('text/plain');
    await api('/api/tasks/' + id, 'PUT', { status: col.dataset.status });
    toast('Task moved'); load();
  });
});

// ----- Buttons: edit / delete (event delegation) -----
document.addEventListener('click', async e => {
  const del = e.target.closest('[data-del]'), ed = e.target.closest('[data-edit]');
  if (del && confirm('Delete this task?')) { await api('/api/tasks/' + del.dataset.del, 'DELETE'); toast('Deleted'); load(); }
  if (ed) openModal(tasks.find(t => t.id == ed.dataset.edit));
});

function openModal(t) {
  editingId = t ? t.id : null;
  $('#mtitle').textContent = t ? 'Edit task' : 'New task';
  form.reset(); $('#err').textContent = '';
  if (t) for (const k of ['title', 'description', 'priority', 'due_date']) form.elements[k].value = t[k] || '';
  modal.showModal();
}
$('#add').onclick = () => openModal();
$('#cancel').onclick = () => modal.close();

form.addEventListener('submit', async e => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(form));
  try {
    editingId ? await api('/api/tasks/' + editingId, 'PUT', body) : await api('/api/tasks', 'POST', body);
    modal.close(); toast('Saved'); load();
  } catch (err) { $('#err').textContent = err.message; }
});

// ----- Search (debounced) + filter -----
let timer;
$('#search').oninput = () => { clearTimeout(timer); timer = setTimeout(load, 250); };
$('#fprio').onchange = load;

// ----- Theme (saved in localStorage) -----
const setTheme = t => { document.documentElement.dataset.theme = t; localStorage.setItem('theme', t); };
setTheme(localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
$('#theme').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');

load();
