import { badge, button, empty, esc, formatDate, heading, option, studentName } from '../ui.js';

export function attendance(db, eventId, query) {
  const events = db.events.filter(event => event.status !== 'draft');
  const event = events.find(event => event.id === eventId) ?? events[0];
  if (!event) return heading('签到台') + empty('暂无可签到活动', '组织者发布活动后即可查看签到名单。');
  const roster = db.registrations.filter(row => row.eventId === event.id && row.status === 'confirmed');
  const checkedIn = roster.filter(row => row.checkedInAt).length;
  const filtered = roster.filter(row => studentName(row.studentId).includes(query.trim()));
  return `${heading('签到台', '根据当前确认名单核验身份并记录到场时间。')}
    <div class="panel panel-body checkin-toolbar">
      <label>签到活动<select id="checkin-event">${events.map(item => option(item.id, item.title, event.id)).join('')}</select></label>
      <form id="roster-search" class="search" role="search"><input name="query" aria-label="搜索名单" placeholder="按学生姓名查找" value="${esc(query)}">
        <button class="text-button" type="submit">搜索</button></form>
    </div>
    <div class="summary-grid">
      <div class="panel stat"><span>应到</span><strong>${roster.length}</strong></div>
      <div class="panel stat"><span>已签到</span><strong>${checkedIn}</strong></div>
      <div class="panel stat"><span>未签到</span><strong>${roster.length - checkedIn}</strong></div>
    </div>
    <div class="section-title"><h2>签到名单</h2><span>共 ${roster.length} 人 · ${esc(event.location)}</span></div>
    ${filtered.length ? `<div class="stack">${filtered.map(row => `<article class="panel result-row"
      data-registration="${esc(row.id)}"><div><strong>${esc(studentName(row.studentId))}</strong>
      <p>${row.checkedInAt ? formatDate(row.checkedInAt) : '已确认报名'}</p></div>
      <div class="row-actions">${row.checkedInAt ? badge('已签到', 'green') : button('确认签到', 'check-in', row.id, 'primary')}</div>
      </article>`).join('')}</div>`
      : empty(query ? '没有匹配的同学' : '暂无确认报名',
        query ? '试试换个姓名搜索，或清除搜索查看全部名单。' : '报名审核通过后，确认名单会自动更新。',
        query ? button('清除搜索', 'clear-attendee-query', '') : '')}`;
}
