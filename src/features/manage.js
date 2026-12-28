import { attendanceHistory, eventAvailability, occupied, queue } from '../domain.js';
import { categories, people } from '../seed.js';
import { badge, button, empty, esc, formatDate, heading, href, localDateTime, option, rowStatus, studentName } from '../ui.js';

export function management(db) {
  const pending = db.registrations.filter(row => row.status === 'pending').length;
  const published = db.events.filter(event => event.status === 'published').length;
  return `${heading('活动管理', '发布活动、处理报名和查看出勤。',
    '<a class="button primary" href="#/edit">创建活动</a>')}
    <div class="summary-grid">
      <div class="panel stat"><span>活动总数</span><strong>${db.events.length}</strong></div>
      <div class="panel stat"><span>已发布活动</span><strong>${published}</strong></div>
      <div class="panel stat"><span>待审核报名</span><strong>${pending}</strong></div>
    </div>
    <div class="section-title"><h2>活动列表</h2><span>共 ${db.events.length} 场</span></div>
    ${db.events.length ? `<div class="stack">${db.events.map(event => {
      const awaiting = db.registrations.filter(row => row.eventId === event.id && row.status === 'pending').length;
      return `<article class="panel result-row"><div>
        <a class="result-title" href="${href('review', event.id)}">${esc(event.title)}</a>
        <p>${formatDate(event.startsAt)} · ${esc(event.location)}</p>
      </div><div class="row-actions">${badge(eventAvailability(db, event))}${awaiting ? badge(awaiting + ' 待审核', 'amber') : ''}
        <a class="button secondary" href="${href('review', event.id)}">管理报名</a>
      </div></article>`;
    }).join('')}</div>`
      : empty('还没有活动', '点击右上角“创建活动”，保存草稿或直接发布。', '<a class="button primary" href="#/edit">创建活动</a>')}`;
}

export function editEvent(event) {
  const defaults = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
  defaults.setHours(14, 0, 0, 0);
  const starts = event?.startsAt ?? defaults;
  const deadline = event?.deadline ?? new Date(defaults.getTime() - 12 * 60 * 60 * 1000);
  return `<a class="back-link" href="#/manage">返回活动管理</a>
    ${heading(event ? '编辑活动' : '创建活动', '草稿仅组织者可见。发布后，学生可在活动列表报名。')}
    <form id="event-form" class="panel panel-body edit-form">
      <input type="hidden" name="id" value="${esc(event?.id)}">
      <div class="form-grid">
        <label>活动名称<input name="title" maxlength="50" value="${esc(event?.title)}" required></label>
        <label>主办社团<input name="club" maxlength="30" value="${esc(event?.club)}" required></label>
        <label>活动分类<select name="category">${Object.entries(categories).map(([key, category]) =>
          option(key, category.label, event?.category)).join('')}</select></label>
        <label>活动名额<input type="number" name="capacity" min="1" max="1000" value="${event?.capacity ?? 20}" required></label>
        <label>活动开始时间<input type="datetime-local" name="startsAt" value="${localDateTime(starts)}" required></label>
        <label>报名截止时间<input type="datetime-local" name="deadline" value="${localDateTime(deadline)}" required></label>
        <label class="span-two">活动地点<input name="location" maxlength="60" value="${esc(event?.location)}" required></label>
        <label class="span-two">活动介绍<textarea name="description" maxlength="800" rows="5" required>${esc(event?.description)}</textarea></label>
      </div>
      <p id="event-error" class="form-error" role="alert"></p>
      <div class="row-actions">
        ${event?.status === 'published' ? '<button class="button primary" type="submit">保存更改</button>'
          : '<button class="button secondary" type="submit" value="draft">保存草稿</button><button class="button primary" type="submit" value="publish">发布活动</button>'}
      </div>
    </form>`;
}

const statuses = { all: '全部', pending: '待审核', confirmed: '已确认', waitlisted: '候补', rejected: '未通过', cancelled: '已取消' };
const profile = id => people.find(person => person.id === id) ?? {};
const decisions = row => row.status === 'pending'
  ? button('拒绝', 'reject', row.id) + button('通过', 'approve', row.id, 'primary') : '';

function promotionHistory(rows) {
  const history = rows.filter(row => row.promotion)
    .sort((a, b) => b.promotion.at.localeCompare(a.promotion.at) || a.promotion.rank - b.promotion.rank);
  return `<section class="promotion-history" aria-label="自动递补记录">
    <div class="section-title"><h2>自动递补记录</h2><span>共 ${history.length} 条</span></div>
    ${history.length ? `<ol class="panel">${history.map(({ studentId, promotion }) => `
      <li><div><strong>${esc(studentName(studentId))}</strong> · 候补第 ${promotion.rank} 位递补成功
        <p>${promotion.reason === 'expansion' ? '活动增加名额' : '已确认学生取消报名'}</p></div>
        <time datetime="${esc(promotion.at)}">${formatDate(promotion.at)}</time></li>`).join('')}</ol>`
      : '<p class="hint">暂无递补记录。确认报名取消或活动扩容后，成功补位的学生会显示在这里。</p>'}
  </section>`;
}

export function reviewPage(db, event, { status = 'all', query = '' } = {}) {
  if (!event) return empty('找不到这个活动', '请从活动管理列表重新选择。');
  const rows = db.registrations.filter(row => row.eventId === event.id);
  const pending = rows.filter(row => row.status === 'pending').length;
  const checkedIn = rows.filter(row => row.checkedInAt).length;
  const waitlist = queue(db, event.id);
  const used = occupied(db, event.id);
  const tabs = Object.entries(statuses).map(([key, label]) => {
    const count = key === 'all' ? rows.length : rows.filter(row => row.status === key).length;
    return `<button class="button secondary" data-filter="${key}" aria-pressed="${status === key}">${label} ${count}</button>`;
  });
  const selected = status === 'waitlisted' ? waitlist : rows.filter(row => status === 'all' || row.status === status);
  const actions = event.status === 'closed' ? '' : `<div class="row-actions">
    <a class="button secondary" href="${href('edit', event.id)}">编辑活动</a>
    ${event.status === 'published' ? button('关闭报名', 'close-event', event.id) : ''}</div>`;
  return `<a class="back-link" href="#/manage">返回活动管理</a>
    ${heading(event.title, '报名与出勤管理', actions)}
    <div class="summary-grid dense">
      <div class="panel stat"><span>已确认 / 名额</span><strong>${occupied(db, event.id)} / ${event.capacity}</strong></div>
      <div class="panel stat"><span>待审核</span><strong>${pending}</strong></div>
      <div class="panel stat"><span>候补</span><strong>${waitlist.length}</strong></div>
      <div class="panel stat"><span>已签到</span><strong>${checkedIn}</strong></div>
    </div>
    <div class="panel review-meter">
      <strong>剩余 ${event.capacity - used} 个名额</strong>
      <progress aria-label="名额使用情况" value="${used}" max="${event.capacity}"></progress><span title="已报名人数 / 总名额">${used}/${event.capacity}</span>
      ${used >= event.capacity ? '<small>名额已满，审核通过后进入候补队列。</small>' : ''}
    </div>
    <div class="section-title"><h2>报名名单</h2><span>共 ${rows.length} 条</span>${badge(eventAvailability(db, event))}</div>
    <div class="review-tools">
      ${tabs.join('')}
      <input type="search" id="student-search" aria-label="搜索学生姓名或学号" placeholder="搜索学生姓名或学号" value="${esc(query)}">
    </div>
    <p id="review-count" aria-live="polite"></p>
    <div class="stack">${selected.map(row => `
      <article class="panel result-row" data-registration="${esc(row.id)}" data-student="${esc(studentName(row.studentId))} ${esc(profile(row.studentId).number)}"><div>
        <strong>${esc(studentName(row.studentId))}</strong> <small>${esc(profile(row.studentId).number)}</small>
        <p>${row.checkedInAt ? '已签到 · ' + formatDate(row.checkedInAt)
          : (row.status === 'waitlisted' ? `候补第 ${waitlist.indexOf(row) + 1} 位 · ` : '') + formatDate(row.createdAt)}</p>
      </div><div class="row-actions">${rowStatus(row)}${button('查看详情', 'profile', row.id)}${decisions(row)}</div></article>`).join('')}</div>
    <div id="review-empty" hidden>${!rows.length ? empty('暂无报名', '学生提交报名后会出现在这里。')
      : empty('没有符合条件的报名', '请切换状态或清空搜索框。')}</div>
    ${promotionHistory(rows)}`;
}

export function reviewDetail(db, eventId, id) {
  const event = db.events.find(item => item.id === eventId);
  const row = db.registrations.find(item => item.eventId === eventId && item.id === id);
  if (!row || !event) return '';
  const person = profile(row.studentId);
  const { rate, attended, missed } = attendanceHistory(db, row.studentId, eventId);
  return `<form method="dialog" class="student-detail">
    <h2 id="dialog-title">${esc(person.name)}</h2>
    <p class="student-meta">${esc(person.college)} · ${esc(person.major)}<br>${esc(person.grade)} · ${esc(person.number)}</p>
    ${row.rejectionReason ? `<p class="reason">拒绝理由：${esc(row.rejectionReason)}</p>` : ''}
    <h3>个人简介</h3>
    <p>${esc(person.bio || '暂无个人简介')}</p>
    <h3>历史履约情况</h3>
    ${rate === null ? '<p>暂无历史记录</p>' : `<div class="history-line">
      <span>履约率 <strong>${rate}%</strong></span><span>履约 ${attended}/${attended + missed} 次</span></div>`}
    <div class="row-actions"><button class="button secondary" value="dismiss" autofocus>关闭</button>${decisions(row)}</div>
  </form>`;
}
