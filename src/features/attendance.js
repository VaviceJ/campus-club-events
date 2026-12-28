import { activeRegistration, activeSelfCheckIn, attendanceRows, attendanceSummary, rosterStates } from '../domain.js';
import { badge, button, empty, esc, formatDate, heading, href, option, studentName } from '../ui.js';
import { renderSVG } from '../vendor/uqr.js';

function checkInStation(event, pageUrl) {
  const session = activeSelfCheckIn(event);
  if (!session) return `<section class="panel panel-body self-checkin">
    <h2>二维码签到</h2>
    <p class="hint">开启后，已确认报名的同学可以打开签到链接或输入签到码。</p>
    <div class="row-actions">${button('发起二维码签到', 'open-self-checkin', event.id, 'primary')}</div>
  </section>`;

  const link = new URL(`${href('checkin', event.id)}/${session.code}`, pageUrl).href;
  return `<section class="panel panel-body self-checkin" data-checkin-expires="${session.expiresAt}">
    <div class="checkin-share">
      <div class="checkin-qr" role="img" aria-label="活动签到二维码">${renderSVG(link, { border: 4 })}</div>
      <div>
        <h2>二维码签到 ${badge('进行中', 'green')}</h2>
        <p class="hint">有效至 ${formatDate(session.expiresAt)}</p>
        <p class="checkin-code">签到码 <strong>${esc(session.code)}</strong></p>
        <p class="hint">使用同一浏览器打开学生签到页，或在「活动签到」里输入签到码。</p>
        <div class="row-actions">
          <a class="button primary" href="${esc(link)}" target="_blank" rel="noopener">打开学生签到页</a>
          ${button('更换签到码', 'open-self-checkin', event.id)}
          ${button('结束自助签到', 'close-self-checkin', event.id)}
        </div>
      </div>
    </div>
  </section>`;
}

export function attendance(db, eventId, view, pageUrl) {
  const events = db.events.filter(event => event.status !== 'draft');
  const event = events.find(event => event.id === eventId) ?? events[0];
  if (!event) return heading('签到台') + empty('暂无可签到活动', '组织者发布活动后即可查看签到名单。');
  const roster = attendanceRows(db, event.id);
  const summary = attendanceSummary(roster);
  const query = view.query.trim();
  const rows = attendanceRows(db, event.id, view.state)
    .filter(row => studentName(row.studentId).includes(query));
  const waiting = query ? ['没有匹配的同学', '试试换个姓名搜索。', button('清除搜索', 'clear-attendee-query', '')]
    : view.state === 'present' ? ['还没有同学签到', '同学到场后在名单中确认签到，记录会显示在这里。']
      : view.state === 'absent' ? ['全部同学都已签到', '当前确认名单里的同学都已到场。']
        : ['暂无确认报名', '报名审核通过后，确认名单会自动更新。'];
  return `${heading('签到台', '根据当前确认名单核验身份并记录到场时间。')}
    <div class="panel panel-body checkin-toolbar">
      <label>签到活动<select id="checkin-event">${events.map(item => option(item.id, item.title, event.id)).join('')}</select></label>
      <form id="roster-search" class="search" role="search"><input name="query" aria-label="搜索名单" placeholder="按学生姓名查找" value="${esc(view.query)}">
        <button class="text-button" type="submit">搜索</button></form>
    </div>
    <div class="summary-grid dense" role="region" aria-label="签到统计" aria-live="polite">
      <div class="panel stat"><span>应到</span><strong>${summary.expected}</strong></div>
      <div class="panel stat"><span>已签到</span><strong>${summary.present}</strong></div>
      <div class="panel stat"><span>未签到</span><strong>${summary.absent}</strong></div>
      <div class="panel stat"><span>出勤率</span><strong>${summary.rate}%</strong></div>
    </div>
    ${checkInStation(event, pageUrl)}
    <div class="section-title"><h2>签到名单</h2><span>共 ${roster.length} 人 · ${esc(event.location)}</span></div>
    <div class="filters">
      <div class="pills" aria-label="签到状态筛选">
        ${Object.entries(rosterStates).map(([state, label]) => `<button type="button" class="pill"
          data-roster-state="${state}" aria-pressed="${view.state === state}">${label}</button>`).join('')}
      </div>
      ${roster.length ? button('导出出勤记录', 'export-roster', event.id) : ''}
    </div>
    ${rows.length ? `<div class="stack">${rows.map(row => `<article class="panel result-row"
      data-registration="${esc(row.id)}"><div><strong>${esc(studentName(row.studentId))}</strong>
      <p>${row.checkedInAt ? formatDate(row.checkedInAt) : '已确认报名'}</p></div>
      <div class="row-actions">${row.checkedInAt ? badge('已签到', 'green') : button('确认签到', 'check-in', row.id, 'primary')}</div>
      </article>`).join('')}</div>`
      : empty(...waiting)}`;
}

export function studentAttendance(db, actor) {
  const entries = db.registrations.filter(row => row.studentId === actor.id && row.status === 'confirmed');
  return heading('活动签到', '为已确认报名的活动签到，并查看到场记录。') + (entries.length
    ? `<div class="stack">${entries.map(row => {
      const event = db.events.find(item => item.id === row.eventId);
      return `<article class="panel result-row"><div><strong>${esc(event.title)}</strong>
        <p>${formatDate(event.startsAt)} · ${esc(event.location)}</p></div>
        <div class="row-actions">${row.checkedInAt ? badge('已签到', 'green') : ''}
        <a class="button secondary" href="${href('checkin', event.id)}">${row.checkedInAt ? '查看签到' : '去签到'}</a></div></article>`;
    }).join('')}</div>`
    : empty('暂无可签到活动', '报名审核通过后，活动会出现在这里。'));
}

export function studentCheckIn(db, actor, event, code) {
  const back = '<a class="back-link" href="#/checkin">返回活动签到</a>';
  if (!event || event.status === 'draft') return back + empty('找不到这场活动', '请询问工作人员获取新的签到链接。');
  const title = heading(event.title, `${actor.name} · ${event.location}`);
  const row = activeRegistration(db, event.id, actor.id);
  if (row?.status !== 'confirmed') {
    return back + title + empty('当前身份暂无签到资格', '请使用报名已确认的学生身份。');
  }
  if (row.checkedInAt) return back + title + empty('已签到', `签到时间 ${formatDate(row.checkedInAt)}`);
  const session = activeSelfCheckIn(event);
  if (!session) {
    return back + title + (code
      ? empty('签到链接已失效', '请联系工作人员获取新的签到二维码或签到码。')
      : empty('自助签到暂未开放', '请等待工作人员发起签到。'));
  }
  return `${back}${title}
    <form id="student-checkin" class="panel panel-body checkin-form" data-event="${esc(event.id)}"
      data-checkin-expires="${session.expiresAt}">
      <label for="student-checkin-code">签到码</label>
      <p class="hint">有效至 ${formatDate(session.expiresAt)}</p>
      <input id="student-checkin-code" name="code" value="${esc(code)}" inputmode="numeric" autocomplete="off"
        maxlength="6" pattern="[0-9]{6}" placeholder="6 位签到码" aria-describedby="student-checkin-error" required>
      <p id="student-checkin-error" class="form-error" role="alert"></p>
      <button class="button primary" type="submit">确认签到</button>
    </form>`;
}
