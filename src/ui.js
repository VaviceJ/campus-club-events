import { people } from './seed.js';

export const status = {
  pending: ['待审核', 'amber'], confirmed: ['报名成功', 'green'],
  waitlisted: ['候补中', 'violet'], cancelled: ['已取消', 'neutral'], rejected: ['未通过', 'red'],
};

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = value => String(value ?? '').replace(/[&<>"']/g, char => entities[char]);
export const href = (view, id) => '#/' + view + (id ? '/' + encodeURIComponent(id) : '');
export const studentName = id => people.find(person => person.id === id)?.name ?? id;
const date = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' });
const time = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const formatDate = value => date.format(new Date(value)) + ' ' + time.format(new Date(value));

export function localDateTime(value) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export const badge = (label, style = 'neutral') => `<span class="badge ${style}">${esc(label)}</span>`;
export const rowStatus = row => badge(...status[row.status]);
export const empty = (title, copy, link = '') => `
  <div class="empty"><span aria-hidden="true">◇</span><h2>${esc(title)}</h2><p>${esc(copy)}</p>${link}</div>`;
export const heading = (title, copy = '', action = '') => `
  <div class="page-heading"><div><h1>${esc(title)}</h1>${copy ? `<p>${esc(copy)}</p>` : ''}</div>${action}</div>`;
export const option = (value, label, selected) => `
  <option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`;
export const button = (label, action, id, style = 'secondary') => `
  <button type="button" class="button ${style}" data-action="${action}" data-id="${esc(id)}">${esc(label)}</button>`;
export const pillGroup = (label, name, options, current) => `
  <div class="filter-group">
    <span class="filter-label">${esc(label)}</span>
    <div class="pills" role="group" aria-label="${esc(label)}">
      ${options.map(([value, text]) => `<button type="button" class="pill" data-filter="${esc(name)}" data-value="${esc(value)}" aria-pressed="${current === value}">${esc(text)}</button>`).join('')}
    </div>
  </div>`;

const paths = {
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  pin: '<path d="M20 10c0 5-8 10-8 10S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  ticket: '<path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V6Z"/><path d="M15 8v2m0 4v2"/>',
  manage: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M8 5V3h8v2m-5 7h2M3 11h18"/>',
  check: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  people: '<circle cx="9" cy="7" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3m2-16a3 3 0 0 1 0 6m4 10v-3a5 5 0 0 0-3-5"/>',
};
export const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
