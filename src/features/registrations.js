import { queue } from '../domain.js';
import { button, empty, esc, formatDate, heading, href, rowStatus } from '../ui.js';

export function registrations(db, actor) {
  const rows = db.registrations.filter(row => row.studentId === actor.id).reverse();
  return heading('我的报名', '查看审核结果、候补顺位和签到记录。') + (rows.length
    ? `<div class="stack">${rows.map(row => {
      const event = db.events.find(item => item.id === row.eventId);
      const position = row.status === 'waitlisted' ? queue(db, event.id).findIndex(item => item.id === row.id) + 1 : 0;
      const canCancel = !row.checkedInAt && Date.parse(event.startsAt) > Date.now()
        && ['confirmed', 'waitlisted', 'pending'].includes(row.status);
      return `<article class="panel result-row">
        <div><a class="result-title" href="${href('event', event.id)}">${esc(event.title)}</a>
        <p>${formatDate(event.startsAt)} · ${esc(event.location)}</p>
        ${row.rejectionReason ? `<p class="reason">拒绝理由：${esc(row.rejectionReason)}</p>` : ''}
        ${position ? `<p>候补第 ${position} 位</p>` : ''}
        ${row.checkedInAt ? `<p>已签到 · ${formatDate(row.checkedInAt)}</p>` : ''}</div>
        <div class="row-actions">${rowStatus(row)}${canCancel ? button('取消报名', 'cancel', row.id) : ''}</div>
      </article>`;
    }).join('')}</div>`
    : empty('还没有报名记录', '去活动列表看看最近有哪些社团活动。', '<a class="button primary" href="#/discover">浏览活动</a>'));
}
