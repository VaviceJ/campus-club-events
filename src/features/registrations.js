import { registrationNextStep, studentRegistrations } from '../domain.js';
import { button, empty, esc, formatDate, heading, href, pillGroup, rowStatus, status } from '../ui.js';

const statusOptions = [['', '全部'], ...Object.entries(status).map(([value, [label]]) => [value, label])];

export function registrations(db, actor, activeStatus = '') {
  const all = studentRegistrations(db, actor.id);
  const rows = activeStatus ? all.filter(row => row.status === activeStatus) : all;
  return heading('我的报名', '查看审核结果、候补顺位和签到记录。') + `
    <div class="filters list-filters">
      ${pillGroup('报名状态', 'mine', statusOptions, activeStatus)}
      <span class="result-count" aria-live="polite">共 ${rows.length} 条${activeStatus ? `（全部 ${all.length} 条）` : ''}</span>
    </div>` + (rows.length
    ? `<div class="stack">${rows.map(row => {
      const event = db.events.find(item => item.id === row.eventId);
      const next = registrationNextStep(db, event, row);
      const action = next.action === 'cancel' ? button('取消报名', 'cancel', row.id)
        : next.action === 'reapply' ? button('重新报名', 'reapply', event.id, 'primary') : '';
      return `<article class="panel result-row" data-registration="${esc(row.id)}">
        <div><a class="result-title" href="${href('event', row.eventId)}">${esc(event?.title ?? '活动已不存在')}</a>
        <p>${event ? `${formatDate(event.startsAt)} · ${esc(event.location)}` : '活动信息不可用'}</p>
        ${row.rejectionReason ? `<p class="reason">拒绝理由：${esc(row.rejectionReason)}</p>` : ''}
        ${row.checkedInAt ? `<p>已签到 · ${formatDate(row.checkedInAt)}</p>` : ''}
        <p class="next-step">${esc(next.text)}</p></div>
        <div class="row-actions">${rowStatus(row)}${action}</div>
      </article>`;
    }).join('')}</div>`
    : all.length
      ? empty('没有符合条件的报名记录', '换一个状态看看，或清除状态筛选查看全部记录。', button('清除状态筛选', 'clear-mine-filter', ''))
      : empty('还没有报名记录', '去活动列表看看最近有哪些社团活动。', '<a class="button primary" href="#/discover">浏览活动</a>'));
}
