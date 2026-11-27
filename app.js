'use strict';

const $ = (selector) => document.querySelector(selector);
const storageKey = 'taskmanagerflow.workspace.v1';
const statuses = { todo: 'To do', progress: 'In progress', done: 'Done' };
const dateToday = () => {
  const date = new Date();
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
};
let state = { projects: [], tasks: [] };
let activeProject = '';
let editingTask = null;
let view = 'board';
let storageReadable = true;

function notice(message) {
  $('#notice').textContent = message;
}

function validState(value) {
  return value && Array.isArray(value.projects) && Array.isArray(value.tasks)
    && value.projects.every((p) => typeof p.id === 'string' && typeof p.name === 'string')
    && value.tasks.every((t) => typeof t.id === 'string' && typeof t.title === 'string'
      && typeof t.description === 'string' && typeof t.project === 'string'
      && typeof t.due === 'string' && Object.hasOwn(statuses, t.status)
      && ['High', 'Medium', 'Low'].includes(t.priority));
}

try {
  const stored = localStorage.getItem(storageKey);
  if (stored) {
    const parsed = JSON.parse(stored);
    if (!validState(parsed)) throw new Error('Invalid workspace');
    state = parsed;
  }
} catch {
  storageReadable = false;
  notice('Saved data could not be loaded. Changes will stay in memory. Export a backup before closing this page.');
}

function save() {
  if (!storageReadable) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    notice('Browser storage is unavailable or full. Export a backup before closing this page.');
  }
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function projectName(id) {
  return state.projects.find((project) => project.id === id)?.name || 'No project';
}

function taskCard(task) {
  const card = element('article', 'task-card');
  const top = element('div', 'card-top');
  top.append(element('span', 'priority ' + task.priority.toLowerCase(), task.priority));
  const edit = element('button', 'edit-task', '⋯');
  edit.setAttribute('aria-label', 'Edit ' + task.title);
  edit.onclick = () => openTask(task);
  top.append(edit);
  const title = element('button', 'task-title', task.title);
  title.onclick = () => openTask(task);
  const description = element('p', 'task-description', task.description);
  const project = element('span', 'card-project', projectName(task.project));
  const bottom = element('div', 'card-bottom');
  const due = element('span', '', task.due
    ? new Date(task.due + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
    : 'No due date');
  if (task.due && task.due < dateToday() && task.status !== 'done') due.className = 'overdue';
  const status = element('select');
  status.setAttribute('aria-label', 'Status of ' + task.title);
  for (const [value, label] of Object.entries(statuses)) {
    status.add(new Option(label, value));
  }
  status.value = task.status;
  status.onchange = () => {
    task.status = status.value;
    save();
    render();
  };
  bottom.append(due, status);
  card.append(top, title, description, project, bottom);
  return card;
}

function render() {
  $('#totalCount').textContent = state.tasks.length;
  $('#allTasks').classList.toggle('active', !activeProject);
  $('#projects').replaceChildren();
  for (const project of state.projects) {
    const button = element('button', 'nav-item');
    button.classList.toggle('active', activeProject === project.id);
    button.append(element('span', 'project-dot'), element('span', 'project-name', project.name));
    button.append(element('span', 'nav-count', state.tasks.filter((t) => t.project === project.id).length));
    button.onclick = () => { activeProject = project.id; render(); };
    $('#projects').append(button);
  }
  const query = $('#search').value.trim().toLowerCase();
  const priority = $('#priorityFilter').value;
  const tasks = state.tasks.filter((task) => (!activeProject || task.project === activeProject)
    && (!priority || task.priority === priority)
    && [task.title, task.description, projectName(task.project)].join(' ').toLowerCase().includes(query));
  $('#statTotal').textContent = tasks.length;
  $('#statProgress').textContent = tasks.filter((t) => t.status === 'progress').length;
  $('#statDone').textContent = tasks.filter((t) => t.status === 'done').length;
  $('#statDue').textContent = tasks.filter((t) => t.due === dateToday() && t.status !== 'done').length;
  const heading = activeProject ? projectName(activeProject) : 'All tasks';
  $('#viewTitle').textContent = $('#breadcrumb').textContent = heading;
  $('#viewCount').textContent = tasks.length + (tasks.length === 1 ? ' task' : ' tasks');
  $('#board').classList.toggle('list-mode', view === 'list');
  $('#boardView').classList.toggle('selected', view === 'board');
  $('#listView').classList.toggle('selected', view === 'list');
  $('#boardView').setAttribute('aria-pressed', String(view === 'board'));
  $('#listView').setAttribute('aria-pressed', String(view === 'list'));
  $('#board').replaceChildren();
  for (const [status, label] of Object.entries(statuses)) {
    const column = element('section', 'column ' + status);
    column.setAttribute('aria-label', label);
    const selected = tasks.filter((task) => task.status === status);
    const header = element('div', 'column-heading');
    header.append(element('span', 'column-dot'), element('span', '', label), element('b', '', selected.length));
    const add = element('button', '', '+');
    add.setAttribute('aria-label', 'Add task to ' + label);
    add.onclick = () => openTask(null, status);
    header.append(add);
    column.append(header);
    for (const task of selected) column.append(taskCard(task));
    if (!selected.length) {
      const empty = element('div', 'empty-column');
      empty.append(element('p', '', query || priority ? 'No matching tasks' : 'A little room for your next step.'));
      const create = element('button', '', 'Add a task');
      create.onclick = () => openTask(null, status);
      empty.append(create);
      column.append(empty);
    }
    $('#board').append(column);
  }
}

function openTask(task = null, status = 'todo') {
  editingTask = task?.id || null;
  $('#taskForm').reset();
  $('#dialogTitle').textContent = task ? 'Edit task' : 'Create a task';
  $('#taskTitle').value = task?.title || '';
  $('#taskDescription').value = task?.description || '';
  $('#taskPriority').value = task?.priority || 'Medium';
  $('#taskStatus').value = task?.status || status;
  $('#taskDate').value = task?.due || '';
  $('#taskProject').replaceChildren(new Option('No project', ''));
  for (const project of state.projects) $('#taskProject').add(new Option(project.name, project.id));
  $('#taskProject').value = task?.project ?? activeProject;
  $('#deleteTask').hidden = !task;
  $('#taskDialog').showModal();
  $('#taskTitle').focus();
}

$('#taskForm').onsubmit = (event) => {
  event.preventDefault();
  const title = $('#taskTitle').value.trim();
  if (!title) { $('#taskTitle').setCustomValidity('Enter a task name.'); $('#taskTitle').reportValidity(); return; }
  const task = {
    id: editingTask || crypto.randomUUID(),
    title,
    description: $('#taskDescription').value.trim(),
    project: $('#taskProject').value,
    priority: $('#taskPriority').value,
    status: $('#taskStatus').value,
    due: $('#taskDate').value,
  };
  const index = state.tasks.findIndex((t) => t.id === editingTask);
  if (index >= 0) state.tasks[index] = task;
  else state.tasks.unshift(task);
  save();
  render();
  $('#taskDialog').close();
};
$('#taskTitle').oninput = () => $('#taskTitle').setCustomValidity('');
$('#newTask').onclick = () => openTask();
$('#closeTask').onclick = () => $('#taskDialog').close();
$('#deleteTask').onclick = () => {
  if (!confirm('Delete this task?')) return;
  state.tasks = state.tasks.filter((task) => task.id !== editingTask);
  save();
  render();
  $('#taskDialog').close();
};
$('#allTasks').onclick = () => { activeProject = ''; render(); };
$('#search').oninput = render;
$('#priorityFilter').onchange = render;
$('#boardView').onclick = () => { view = 'board'; render(); };
$('#listView').onclick = () => { view = 'list'; render(); };
$('#addProject').onclick = () => {
  $('#projectForm').reset();
  $('#projectDialog').showModal();
  $('#projectName').focus();
};
$('#closeProject').onclick = () => $('#projectDialog').close();
$('#projectForm').onsubmit = (event) => {
  event.preventDefault();
  const name = $('#projectName').value.trim();
  if (!name) { $('#projectName').setCustomValidity('Enter a project name.'); $('#projectName').reportValidity(); return; }
  const existing = state.projects.find((p) => p.name.toLowerCase() === name.toLowerCase());
  const project = existing || { id: crypto.randomUUID(), name };
  if (!existing) state.projects.push(project);
  activeProject = project.id;
  save();
  render();
  $('#projectDialog').close();
};
$('#projectName').oninput = () => $('#projectName').setCustomValidity('');
$('#privacyButton').onclick = () => $('#privacyDialog').showModal();
$('#closePrivacy').onclick = () => $('#privacyDialog').close();
$('#exportTasks').onclick = () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = element('a');
  link.href = url;
  link.download = 'taskmanagerflow-' + dateToday() + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
window.addEventListener('storage', (event) => {
  if (event.key !== storageKey) return;
  try {
    const incoming = event.newValue ? JSON.parse(event.newValue) : { projects: [], tasks: [] };
    if (!validState(incoming)) throw new Error('Invalid workspace');
    state = incoming;
    if (!state.projects.some((p) => p.id === activeProject)) activeProject = '';
    render();
  } catch {
    notice('A workspace update could not be loaded. Export a backup before closing.');
  }
});
$('#today').textContent = new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
render();
