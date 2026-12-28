import { categories } from './seed.js';

export function occupied(db, eventId) {
  return db.registrations.filter(row => row.eventId === eventId && row.status === 'confirmed').length;
}

export function queue(db, eventId) {
  return db.registrations.filter(row => row.eventId === eventId && row.status === 'waitlisted')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function activeRegistration(db, eventId, studentId) {
  return db.registrations.find(row => row.eventId === eventId && row.studentId === studentId
    && !['cancelled', 'rejected'].includes(row.status));
}

export function eventAvailability(db, event, now = Date.now()) {
  if (event.status === 'draft') return '草稿';
  if (event.status === 'closed' || Date.parse(event.deadline) <= now) return '报名截止';
  return occupied(db, event.id) >= event.capacity ? '可候补' : '报名中';
}

const day = 24 * 60 * 60 * 1000;
export const timeWindows = { week: 7 * day, month: 30 * day };

export function matchesTime(event, time, now = Date.now()) {
  const window = timeWindows[time];
  if (!window) return true;
  const starts = Date.parse(event.startsAt);
  return starts > now && starts <= now + window;
}

export function filterEvents(db, filters = {}, now = Date.now()) {
  const query = String(filters.query ?? '').trim().toLowerCase();
  const { category = '', time = '', availability = '' } = filters;
  return db.events.filter(event => event.status !== 'draft')
    .filter(event => !category || event.category === category)
    .filter(event => !query || [event.title, event.club, event.location].join(' ').toLowerCase().includes(query))
    .filter(event => matchesTime(event, time, now))
    .filter(event => !availability || eventAvailability(db, event, now) === availability)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export function studentRegistrations(db, studentId, statusFilter = '') {
  return db.registrations
    .filter(row => row.studentId === studentId && (!statusFilter || row.status === statusFilter))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function registrationNextStep(db, event, row, now = Date.now()) {
  if (!event) return { text: '活动已不存在。', action: null };
  const started = Date.parse(event.startsAt) <= now;
  const open = ['报名中', '可候补'].includes(eventAvailability(db, event, now));
  if (row.checkedInAt) return { text: '已签到，不能取消报名。', action: null };
  if (row.status === 'pending') {
    return started
      ? { text: '活动已开始，未审核的申请不再处理。', action: null }
      : { text: '等待组织者审核，审核前可以取消申请。', action: 'cancel' };
  }
  if (row.status === 'confirmed') {
    return started
      ? { text: '报名已确认，活动已开始。', action: null }
      : { text: '已占用名额，活动开始前可以取消；取消后名额会递补给候补同学。', action: 'cancel' };
  }
  if (row.status === 'waitlisted') {
    if (started) return { text: '活动已开始，候补不再递补。', action: null };
    const position = queue(db, event.id).findIndex(item => item.id === row.id) + 1;
    return {
      text: `已通过审核，正在候补第 ${position} 位；空出名额后按申请时间自动补位，也可以取消候补。`,
      action: 'cancel',
    };
  }
  if (['rejected', 'cancelled'].includes(row.status)) {
    if (activeRegistration(db, event.id, row.studentId)) {
      return { text: '已重新提交报名，请以最新一条记录为准。', action: null };
    }
    if (open) return { text: `${row.status === 'rejected' ? '审核未通过' : '已取消报名'}，报名仍开放，可以重新提交报名。`, action: 'reapply' };
    return { text: `${row.status === 'rejected' ? '审核未通过' : '已取消报名'}，当前已不能重新报名。`, action: null };
  }
  return { text: '', action: null };
}

function requireRole(actor, role) {
  if (actor?.role !== role) throw new Error('当前演示身份不能执行此操作。');
}

function getEvent(db, id) {
  const event = db.events.find(item => item.id === id);
  if (!event) throw new Error('活动不存在，请刷新后重试。');
  return event;
}

function getRegistration(db, id) {
  const row = db.registrations.find(item => item.id === id);
  if (!row) throw new Error('报名记录不存在，请刷新后重试。');
  return row;
}

function fillVacancies(db, event, now, reason) {
  if (event.status === 'draft' || Date.parse(event.startsAt) <= now) return [];
  const available = Math.max(0, event.capacity - occupied(db, event.id));
  const promoted = queue(db, event.id).slice(0, available);
  promoted.forEach((row, index) => {
    row.status = 'confirmed';
    // 普通审核也会经过候补队列，仅释放名额和扩容产生递补历史。
    if (reason) row.promotion = { reason, at: new Date(now).toISOString(), rank: index + 1 };
  });
  return promoted;
}

export function saveEvent(db, actor, data, now = Date.now()) {
  requireRole(actor, 'organizer');
  const existing = data.id ? getEvent(db, data.id) : undefined;
  if (existing?.status === 'closed') throw new Error('已关闭的活动不能编辑。');
  const { title, club, location, description } = Object.fromEntries(
    ['title', 'club', 'location', 'description'].map(key => [key, String(data[key] ?? '').trim()]),
  );
  if (!title || !club || !location || !description) throw new Error('请填写标题、社团、地点和活动介绍。');
  if (title.length > 50 || club.length > 30 || location.length > 60 || description.length > 800) {
    throw new Error('活动信息超过字数限制。');
  }
  if (!Object.hasOwn(categories, data.category)) throw new Error('请选择有效的活动分类。');
  const capacity = Number(data.capacity);
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 1000) throw new Error('名额必须是 1–1000 的整数。');
  if (existing && capacity < occupied(db, existing.id)) throw new Error('名额不能少于已确认报名人数。');
  const starts = Date.parse(data.startsAt);
  const deadline = Date.parse(data.deadline);
  if (!Number.isFinite(starts) || !Number.isFinite(deadline) || deadline >= starts) {
    throw new Error('请选择有效时间，报名截止须早于活动开始。');
  }
  const status = existing?.status === 'published' || data.publish ? 'published' : 'draft';
  if (status === 'published' && existing?.status !== 'published' && deadline <= now) {
    throw new Error('发布时，报名截止时间须晚于当前时间。');
  }
  const values = {
    title, club, location, description, capacity, category: data.category, status,
    startsAt: new Date(starts).toISOString(), deadline: new Date(deadline).toISOString(),
  };
  if (existing) {
    const expanded = capacity > existing.capacity;
    Object.assign(existing, values);
    fillVacancies(db, existing, now, expanded ? 'expansion' : undefined);
    return existing;
  }
  const event = { id: crypto.randomUUID(), ...values };
  db.events.push(event);
  return event;
}

export function closeEvent(db, actor, id) {
  requireRole(actor, 'organizer');
  const event = getEvent(db, id);
  if (event.status !== 'published') throw new Error('只有已发布活动可以关闭报名。');
  event.status = 'closed';
  return event;
}

export function apply(db, actor, id, now = Date.now()) {
  requireRole(actor, 'student');
  const event = getEvent(db, id);
  if (!['报名中', '可候补'].includes(eventAvailability(db, event, now))) throw new Error('该活动已停止接受报名。');
  if (activeRegistration(db, id, actor.id)) throw new Error('你已经有一条有效的报名记录。');
  const row = {
    id: crypto.randomUUID(), eventId: id, studentId: actor.id, status: 'pending',
    createdAt: new Date(now).toISOString(), checkedInAt: null,
  };
  db.registrations.push(row);
  return row;
}

export function review(db, actor, id, decision, now = Date.now(), reason = '') {
  requireRole(actor, 'organizer');
  const row = getRegistration(db, id);
  const event = getEvent(db, row.eventId);
  if (row.status !== 'pending') throw new Error('该记录已处理。');
  if (decision === 'reject') {
    if (typeof reason !== 'string' || !reason.trim()) throw new Error('请填写拒绝理由。');
    row.rejectionReason = reason.trim();
    row.status = 'rejected';
  } else if (decision === 'approve') {
    if (event.status === 'draft' || Date.parse(event.startsAt) <= now) throw new Error('该活动无法再审核报名。');
    row.status = 'waitlisted';
    fillVacancies(db, event, now);
  } else {
    throw new Error('无法识别的审核操作。');
  }
  return row;
}

export function cancel(db, actor, id, now = Date.now()) {
  requireRole(actor, 'student');
  const row = getRegistration(db, id);
  if (row.studentId !== actor.id) throw new Error('只能取消自己的报名。');
  if (!['confirmed', 'waitlisted', 'pending'].includes(row.status)) throw new Error('此记录无法再次取消。');
  if (row.checkedInAt) throw new Error('已签到的报名不能取消。');
  const event = getEvent(db, row.eventId);
  if (Date.parse(event.startsAt) <= now) throw new Error('活动已开始，无法取消报名。');
  const freedSeat = row.status === 'confirmed';
  row.status = 'cancelled';
  return freedSeat ? fillVacancies(db, event, now, 'cancellation') : [];
}

export function checkIn(db, actor, id, now = Date.now()) {
  requireRole(actor, 'staff');
  return recordCheckIn(getRegistration(db, id), now);
}

function recordCheckIn(row, now) {
  if (row?.status !== 'confirmed') throw new Error('只有已确认报名的同学可以签到。');
  if (row.checkedInAt) throw new Error('该同学已签到。');
  row.checkedInAt = new Date(now).toISOString();
  return row;
}

export function attendanceHistory(db, studentId, eventId, now = Date.now()) {
  const events = new Map(db.events.map(event => [event.id, event]));
  const past = db.registrations.filter(row => row.eventId !== eventId && row.studentId === studentId)
    .map(row => ({ ...row, title: events.get(row.eventId)?.title, endsAt: events.get(row.eventId)?.endsAt }));
  const records = [...past, ...(db.archive ?? [])].filter(row =>
    row.studentId === studentId && Date.parse(row.endsAt) <= now &&
    ['confirmed', 'cancelled'].includes(row.status))
    .sort((a, b) => Date.parse(b.endsAt) - Date.parse(a.endsAt));
  const confirmed = records.filter(row => row.status === 'confirmed');
  const attended = confirmed.filter(row => row.checkedInAt).length;
  return { records, attended, missed: confirmed.length - attended, cancelled: records.length - confirmed.length,
    rate: confirmed.length ? Math.round(1000 * attended / confirmed.length) / 10 : null };
}

// 签到名单只由已确认报名推导，筛选不改变记录本身。
export const rosterStates = { all: '全部', present: '已签到', absent: '未签到' };

export function attendanceRows(db, eventId, state = 'all') {
  return db.registrations
    .filter(row => row.eventId === eventId && row.status === 'confirmed')
    .filter(row => state === 'present' ? Boolean(row.checkedInAt) : state === 'absent' ? !row.checkedInAt : true)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function attendanceSummary(rows) {
  const present = rows.filter(row => row.checkedInAt).length;
  return {
    expected: rows.length, present, absent: rows.length - present,
    rate: rows.length ? Math.round((present / rows.length) * 100) : 0,
  };
}

const selfCheckInDuration = 10 * 60_000;

export function activeSelfCheckIn(event, now = Date.now()) {
  const session = event?.selfCheckIn;
  return session?.expiresAt > now ? session : undefined;
}

export function openSelfCheckIn(db, actor, eventId, now = Date.now()) {
  requireRole(actor, 'staff');
  const event = getEvent(db, eventId);
  if (event.status === 'draft') throw new Error('活动发布后才能发起签到。');
  const random = new Uint32Array(1);
  let code;
  do {
    crypto.getRandomValues(random);
    code = String(100_000 + random[0] % 900_000);
  } while (code === event.selfCheckIn?.code);
  event.selfCheckIn = { code, expiresAt: now + selfCheckInDuration };
  return event.selfCheckIn;
}

export function closeSelfCheckIn(db, actor, eventId) {
  requireRole(actor, 'staff');
  const event = getEvent(db, eventId);
  delete event.selfCheckIn;
}

export function selfCheckIn(db, actor, eventId, code, now = Date.now()) {
  requireRole(actor, 'student');
  const event = getEvent(db, eventId);
  const session = activeSelfCheckIn(event, now);
  if (!session) throw new Error('自助签到尚未开启或已经结束。');
  if (String(code ?? '').trim() !== session.code) throw new Error('签到码有误或已更新，请核对后重试。');
  return recordCheckIn(activeRegistration(db, eventId, actor.id), now);
}
