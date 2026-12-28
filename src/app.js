import { api, storageKey } from './api.js';
import { attendanceRows } from './domain.js';
import { csvName, rosterCsv, saveCsv } from './export.js';
import { people } from './seed.js';
import { attendance, studentAttendance, studentCheckIn } from './features/attendance.js';
import { detail, discover } from './features/discover.js';
import { editEvent, management, reviewDetail, reviewPage } from './features/manage.js';
import { registrations } from './features/registrations.js';
import { empty, href, icon, option, studentName } from './ui.js';

const header = document.querySelector('#header');
const main = document.querySelector('main');
const notice = document.querySelector('#notice');
const dialog = document.querySelector('#dialog');
const roleHome = { student: 'discover', organizer: 'manage', staff: 'attendance' };
const filters = { category: '', query: '', time: '', availability: '' };
const reviewFilters = { status: 'all', query: '' };

function filterStudents() {
  const rows = main.querySelectorAll('[data-student]');
  let count = 0;
  for (const row of rows) {
    row.hidden = !row.dataset.student.includes(reviewFilters.query.trim());
    if (!row.hidden) count++;
  }
  main.querySelector('#review-count').textContent = `共 ${count} 条报名记录`;
  main.querySelector('#review-empty').hidden = count > 0;
}

let registrationFilter = '';
let rosterView = { state: 'all', query: '' };
let actor = people.find(person => person.id === sessionStorage.getItem('campus-demo-actor')) ?? people[0];
let renderCount = 0;
let noticeTimer;
let checkInExpiryTimer;
let confirmation;
let busy = false;

function route() {
  const [view = 'discover', id, code] = location.hash.slice(2).split('/');
  try {
    return { view: view || 'discover', id: id ? decodeURIComponent(id) : undefined, code };
  } catch {
    return { view: 'missing' };
  }
}

function nav(view, current, label, name) {
  return `<a href="${href(view)}"${current ? ' aria-current="page"' : ''}>${icon(name)}${label}</a>`;
}

function navigation(view) {
  const links = [
    nav('discover', ['discover', 'event'].includes(view), '发现活动', 'grid'),
    actor.role === 'student' ? nav('mine', view === 'mine', '我的报名', 'ticket') : '',
    actor.role === 'student' ? nav('checkin', view === 'checkin', '活动签到', 'check') : '',
    actor.role === 'organizer' ? nav('manage', ['manage', 'review', 'edit'].includes(view), '活动管理', 'manage') : '',
    actor.role === 'staff' ? nav('attendance', view === 'attendance', '签到台', 'check') : '',
  ];
  return `<div class="shell header-inner">
    <a class="brand" href="#/discover"><span>校集<span class="brand-dot" aria-hidden="true">.</span></span><small>校园社团活动</small></a>
    <nav aria-label="主导航">${links.join('')}</nav>
    <label class="identity"><span>演示身份</span><select id="actor" aria-label="演示身份">
      <optgroup label="学生">${people.filter(person => person.role === 'student').map(person => option(person.id, person.name, actor.id)).join('')}</optgroup>
      <optgroup label="管理端">${people.filter(person => person.role !== 'student').map(person => option(person.id, person.name, actor.id)).join('')}</optgroup>
    </select></label>
  </div>`;
}

const allowed = { mine: 'student', checkin: 'student', manage: 'organizer', edit: 'organizer', review: 'organizer', attendance: 'staff' };

function page(db, view, id, code) {
  if (Object.hasOwn(allowed, view) && actor.role !== allowed[view]) {
    return empty('当前身份无法访问这个页面', '可在顶部切换演示身份。', '<a class="button primary" href="#/discover">浏览活动</a>');
  }
  const event = db.events.find(item => item.id === id);
  switch (view) {
    case 'discover': return discover(db, filters);
    case 'event': return detail(db, event, actor);
    case 'mine': return registrations(db, actor, registrationFilter);
    case 'checkin': return id ? studentCheckIn(db, actor, event, code) : studentAttendance(db, actor);
    case 'manage': return management(db);
    case 'review': return reviewPage(db, event, reviewFilters);
    case 'edit':
      return id && (!event || event.status === 'closed')
        ? empty('无法编辑该活动', '请返回活动管理重新选择。') : editEvent(event);
    case 'attendance': return attendance(db, id, rosterView, location.href);
    default: return empty('页面不存在', '请从活动列表继续。', '<a class="button primary" href="#/discover">浏览活动</a>');
  }
}

async function render({ navigate = false } = {}) {
  if (navigate) {
    Object.assign(reviewFilters, { status: 'all', query: '' });
    if (dialog.open) dialog.close('dismiss');
  }
  const request = ++renderCount;
  const { view, id, code } = route();
  clearTimeout(checkInExpiryTimer);
  if (!header.firstElementChild || navigate) header.innerHTML = navigation(view);
  try {
    const db = await api.snapshot();
    if (request !== renderCount) return;
    main.innerHTML = page(db, view, id, code);
    const expiry = main.querySelector('[data-checkin-expires]')?.dataset.checkinExpires;
    if (expiry) checkInExpiryTimer = setTimeout(render, Math.max(0, Number(expiry) - Date.now()));
    if (main.querySelector('#student-search')) filterStudents();
  } catch {
    main.innerHTML = empty('无法读取演示数据', '请检查浏览器是否允许本地存储，或使用页面底部的重置按钮。');
  }
  if (!navigate) return;
  main.focus({ preventScroll: true });
  if (view === 'discover' && id === 'list') document.querySelector('#event-list')?.scrollIntoView();
  else window.scrollTo(0, 0);
}

function flash(message, error = false) {
  clearTimeout(noticeTimer);
  notice.textContent = message;
  notice.classList.toggle('error', error);
  noticeTimer = setTimeout(() => { notice.textContent = ''; }, 5500);
}

async function mutate(action, args, success, after, onError = message => flash(message, true)) {
  if (busy) return;
  busy = true;
  try {
    const result = await api.perform(action, actor.id, ...args);
    flash(typeof success === 'function' ? success(result) : success);
    if (after) after(result);
    else await render();
  } catch (error) {
    onError(error.message);
  } finally {
    busy = false;
  }
}

function confirm(title, copy, callback) {
  dialog.innerHTML = `<form method="dialog"><h2 id="dialog-title"></h2><p></p>
    <div class="row-actions"><button type="submit" class="button secondary" value="dismiss" autofocus>返回</button>
    <button type="submit" class="button primary" value="confirm">确认</button></div></form>`;
  dialog.querySelector('h2').textContent = title;
  dialog.querySelector('p').textContent = copy;
  confirmation = callback;
  dialog.returnValue = 'dismiss';
  dialog.showModal();
}

dialog.addEventListener('close', () => {
  const callback = confirmation;
  confirmation = undefined;
  if (dialog.returnValue === 'confirm') callback?.();
});

dialog.addEventListener('click', event => {
  const control = event.target.closest('.student-detail [data-action]');
  if (!control) return;
  const { action, id } = control.dataset;
  confirmation = () => actions[action](id);
  dialog.close('confirm');
});

async function exportRoster(eventId) {
  try {
    const db = await api.snapshot();
    const event = db.events.find(item => item.id === eventId);
    const rows = attendanceRows(db, eventId);
    saveCsv(csvName(event), rosterCsv(rows));
    flash(`已导出「${event.title}」的 ${rows.length} 条出勤记录。`);
  } catch {
    flash('导出出勤记录失败，请刷新页面后重试。', true);
  }
}

const actions = {
  profile: async id => {
    if (actor.role !== 'organizer') return;
    const content = reviewDetail(await api.snapshot(), route().id, id);
    if (!content) return flash('报名记录已更新，请刷新页面。', true);
    dialog.innerHTML = content;
    dialog.returnValue = 'dismiss';
    dialog.showModal();
  },
  apply: id => mutate('apply', [id], '报名已提交，请等待审核。'),
  reapply: id => mutate('apply', [id], '报名已重新提交，请等待审核。'),
  approve: id => mutate('review', [id, 'approve'], row => row.status === 'confirmed'
    ? '审核通过，已确认名额。' : '审核通过，已加入候补。'),
  reject: id => {
    dialog.innerHTML = `<form id="reject-form">
      <h2 id="dialog-title">拒绝报名</h2>
      <p>学生将在「我的报名」中看到理由。</p>
      <label>拒绝理由<textarea name="reason" rows="4" required autofocus></textarea></label>
      <div role="alert"></div>
      <div class="row-actions"><button type="button" class="button secondary">返回</button>
      <button type="submit" class="button primary">确认拒绝</button></div></form>`;
    const form = dialog.querySelector('form');
    const message = form.querySelector('[role="alert"]');
    form.querySelector('button').onclick = () => dialog.close('dismiss');
    form.onsubmit = event => {
      event.preventDefault();
      const reason = form.elements.reason.value.trim();
      if (!reason) {
        message.textContent = '请填写拒绝理由。';
        form.elements.reason.focus();
        return;
      }
      mutate('review', [id, 'reject', undefined, reason], '已拒绝本次报名。', () => {
        dialog.close('dismiss');
        render();
      }, error => { message.textContent = error; });
    };
    dialog.returnValue = 'dismiss';
    dialog.showModal();
  },
  cancel: id => confirm('取消报名？', '已确认报名取消后，空出的名额将自动分配给符合条件的候补学生。', () =>
    mutate('cancel', [id], promoted => promoted.length ? `已取消报名，${studentName(promoted[0].studentId)}等 ${promoted.length} 人补位。` : '已取消报名。')),
  'close-event': id => confirm('关闭报名？', '学生将无法提交新申请，现有报名仍可审核与签到。', () =>
    mutate('closeEvent', [id], '已关闭报名。')),
  'check-in': id => mutate('checkIn', [id], '签到成功。'),
  'open-self-checkin': id => mutate('openSelfCheckIn', [id], '签到二维码已生成，有效期 10 分钟。'),
  'close-self-checkin': id => mutate('closeSelfCheckIn', [id], '自助签到已结束。'),
  'export-roster': id => exportRoster(id),
  'clear-filters': () => {
    Object.assign(filters, { category: '', query: '', time: '', availability: '' });
    render();
  },
  'clear-mine-filter': () => {
    registrationFilter = '';
    render();
  },
  'clear-attendee-query': () => {
    rosterView.query = '';
    render();
  },
};

main.addEventListener('click', event => {
  const pill = event.target.closest('[data-filter]');
  if (pill) {
    const { filter, value } = pill.dataset;
    if (filter === 'mine') registrationFilter = value;
    else if (value === undefined) reviewFilters.status = filter;
    else filters[filter] = value;
    render().then(() => [...main.querySelectorAll(`[data-filter="${CSS.escape(filter)}"]`)]
      .find(button => button.dataset.value === value)?.focus({ preventScroll: true }));
    return;
  }
  const state = event.target.closest('[data-roster-state]');
  if (state) {
    rosterView.state = state.dataset.rosterState;
    render().then(() => main.querySelector('[data-roster-state][aria-pressed="true"]')?.focus({ preventScroll: true }));
    return;
  }
  const control = event.target.closest('[data-action]');
  if (control && Object.hasOwn(actions, control.dataset.action)) actions[control.dataset.action](control.dataset.id);
});

main.addEventListener('input', event => {
  if (event.target.id !== 'student-search') return;
  reviewFilters.query = event.target.value;
  filterStudents();
});

main.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.target;
  const formId = form.getAttribute('id');
  const fields = Object.fromEntries(new FormData(form));
  if (formId === 'search') {
    filters.query = fields.query;
    render().then(() => main.querySelector('#search input')?.focus({ preventScroll: true }));
  } else if (formId === 'roster-search') {
    rosterView.query = fields.query;
    render().then(() => main.querySelector('#roster-search input')?.focus({ preventScroll: true }));
  } else if (formId === 'student-checkin') {
    mutate('selfCheckIn', [form.dataset.event, fields.code], '签到成功。', undefined,
      message => { form.querySelector('#student-checkin-error').textContent = message; });
  } else if (formId === 'event-form') {
    const publish = event.submitter?.value === 'publish';
    mutate('saveEvent', [{ ...fields, publish }], row => publish ? '活动已发布。'
      : (row.status === 'draft' ? '草稿已保存。' : '活动已更新。'),
    row => { location.hash = href('review', row.id); },
    message => { form.querySelector('#event-error').textContent = message; });
  }
});

main.addEventListener('change', event => {
  if (event.target.id !== 'checkin-event') return;
  rosterView = { state: 'all', query: '' };
  location.hash = href('attendance', event.target.value);
});

header.addEventListener('change', event => {
  if (event.target.id !== 'actor') return;
  actor = people.find(person => person.id === event.target.value) ?? people[0];
  sessionStorage.setItem('campus-demo-actor', actor.id);
  registrationFilter = '';
  const next = route().view === 'checkin' && actor.role === 'student' ? location.hash : href(roleHome[actor.role]);
  if (location.hash === next) render({ navigate: true });
  else location.hash = next;
});

document.querySelector('#reset').addEventListener('click', () => {
  confirm('重置演示数据？', '当前浏览器里创建的活动和报名记录会恢复为初始样例。', async () => {
    try {
      await api.reset();
      Object.assign(filters, { category: '', query: '', time: '', availability: '' });
      rosterView = { state: 'all', query: '' };
      registrationFilter = '';
      actor = people[0];
      sessionStorage.removeItem('campus-demo-actor');
      const next = href('discover');
      if (location.hash === next) await render({ navigate: true });
      else location.hash = next;
      flash('演示数据已重置。');
    } catch {
      flash('无法重置数据，请确认浏览器允许本地存储。', true);
    }
  });
});

window.addEventListener('hashchange', () => {
  // 原生跳转链接给键盘用户使用，不当作 SPA 路由处理。
  if (location.hash === '#main-content') return;
  render({ navigate: true });
});
window.addEventListener('storage', event => {
  if (event.key === storageKey && route().view !== 'edit') render();
});
render({ navigate: true });
