import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  attendanceHistory, activeRegistration, apply, cancel, checkIn, closeEvent, closeSelfCheckIn, occupied, filterEvents, matchesTime, registrationNextStep, studentRegistrations,
  openSelfCheckIn, queue, review, saveEvent, selfCheckIn,
} from '../src/domain.js';
import { createSeed, people } from '../src/seed.js';

const now = new Date('2026-12-14T02:00:00Z').getTime();
const [lin, chen, zhou, tang, organizer, staff] = people;
const seed = () => createSeed(new Date(now));
const sample = {
  title: '纸艺体验', club: '手工社', location: '活动中心', description: '带走自己的作品。',
  capacity: 1, category: 'workshop', startsAt: '2026-12-19T06:00:00Z', deadline: '2026-12-18T06:00:00Z',
};

test('草稿发布后可以报名，通过审核后可签到', () => {
  const db = seed();
  const event = saveEvent(db, organizer, sample, now);
  assert.equal(event.status, 'draft');
  assert.throws(() => apply(db, lin, event.id, now), /停止接受/);
  saveEvent(db, organizer, { ...sample, id: event.id, publish: true }, now);
  const row = apply(db, lin, event.id, now);
  assert.equal(row.status, 'pending');
  assert.throws(() => checkIn(db, staff, row.id, now), /已确认/);
  assert.equal(review(db, organizer, row.id, 'approve', now).status, 'confirmed');
  assert.equal(checkIn(db, staff, row.id, now).checkedInAt, new Date(now).toISOString());
  assert.throws(() => checkIn(db, staff, row.id, now), /已签到/);
  assert.throws(() => cancel(db, lin, row.id, now), /已签到/);
});

test('候补按申请顺序补位，已取消报名失去签到资格', () => {
  const db = seed();
  assert.deepEqual(queue(db, 'print').map(row => row.studentId), [zhou.id, tang.id]);
  assert.deepEqual(cancel(db, lin, 'r1', now).map(row => row.studentId), [zhou.id]);
  assert.equal(occupied(db, 'print'), 2);
  assert.equal(activeRegistration(db, 'print', zhou.id).status, 'confirmed');
  assert.equal(activeRegistration(db, 'print', tang.id).status, 'waitlisted');
  assert.throws(() => checkIn(db, staff, 'r1', now), /已确认/);
  assert.throws(() => cancel(db, lin, 'r1', now), /无法再次/);
});

test('满额时审核通过进入候补，尚未审核不会被递补', () => {
  const db = seed();
  const event = saveEvent(db, organizer, { ...sample, publish: true }, now);
  const first = apply(db, lin, event.id, now);
  const unreviewed = apply(db, chen, event.id, now + 1000);
  const last = apply(db, zhou, event.id, now + 2000);
  review(db, organizer, first.id, 'approve', now);
  assert.equal(review(db, organizer, last.id, 'approve', now).status, 'waitlisted');
  cancel(db, lin, first.id, now);
  assert.equal(last.status, 'confirmed');
  assert.equal(unreviewed.status, 'pending');
  assert.equal(occupied(db, event.id), 1);
});

test('关闭报名挡住新申请，现有候补仍可递补', () => {
  const db = seed();
  closeEvent(db, organizer, 'print');
  assert.throws(() => apply(db, lin, 'print', now), /停止接受/);
  assert.equal(cancel(db, lin, 'r1', now)[0].studentId, zhou.id);
});

test('拒绝重复申请、越权、无效日期、容量下调和活动开始后取消', () => {
  const db = seed();
  assert.throws(() => apply(db, lin, 'print', now), /有效的报名/);
  assert.throws(() => cancel(db, chen, 'r1', now), /自己的报名/);
  assert.throws(() => review(db, staff, 'r5', 'approve', now), /身份/);
  assert.throws(() => review(db, organizer, 'r1', 'approve', now), /已处理/);
  assert.throws(() => saveEvent(db, organizer, { ...sample, startsAt: 'bad' }, now), /有效时间/);
  assert.throws(() => saveEvent(db, organizer, { ...sample, id: 'print' }, now), /少于已确认/);
  assert.throws(() => cancel(db, lin, 'r1', Date.parse(db.events[0].startsAt)), /已开始/);
});

test('出勤率排除取消、未结束、结束时间未知、候补与本次活动', () => {
  const db = createSeed(new Date(now));
  const history = attendanceHistory(db, 'lin', 'film', now);
  assert.deepEqual([history.rate, history.cancelled, history.missed], [50, 1, 1]);
  delete db.archive;
  assert.equal(attendanceHistory(db, 'lin', 'film', now).rate, null);
  db.events[0].endsAt = new Date(now + 1).toISOString();
  assert.equal(attendanceHistory(db, 'lin', 'film', now).rate, null);
  db.events[0].endsAt = new Date(now - 1).toISOString();
  assert.equal(attendanceHistory(db, 'lin', 'film', now).rate, 0);
  assert.equal(attendanceHistory(db, 'lin', 'print', now).rate, null);
  assert.equal(attendanceHistory(db, 'zhou', 'film', now).rate, null);
});

test('拒绝报名必须填写理由，校验失败时保留待审核状态', () => {
  const db = seed();
  assert.throws(() => review(db, organizer, 'r5', 'reject', now, '   '), /拒绝理由/);
  const row = review(db, organizer, 'r5', 'reject', now, '  请补充材料  ');
  assert.equal(row.status, 'rejected');
  assert.equal(row.rejectionReason, '请补充材料');
});

test('学生用有效签到码更新原有报名记录，与人工签到共用去重规则', () => {
  const db = seed();
  const { code } = openSelfCheckIn(db, staff, 'print', now);
  assert.match(code, /^\d{6}$/);
  const row = selfCheckIn(db, lin, 'print', code, now + 1000);
  assert.equal(row, activeRegistration(db, 'print', lin.id));
  assert.equal(row.checkedInAt, new Date(now + 1000).toISOString());
  assert.throws(() => selfCheckIn(db, lin, 'print', code, now + 2000), /已签到/);
  assert.throws(() => checkIn(db, staff, row.id, now + 2000), /已签到/);
});

test('自助签到校验角色、签到码与当前报名资格', () => {
  const db = seed();
  const draft = saveEvent(db, organizer, sample, now);
  assert.throws(() => openSelfCheckIn(db, lin, 'print', now), /身份/);
  assert.throws(() => openSelfCheckIn(db, staff, draft.id, now), /发布/);
  const { code } = openSelfCheckIn(db, staff, 'print', now);
  const film = openSelfCheckIn(db, staff, 'film', now);
  assert.throws(() => selfCheckIn(db, staff, 'print', code, now), /身份/);
  assert.throws(() => selfCheckIn(db, chen, 'print', '000000', now), /有误/);
  assert.throws(() => selfCheckIn(db, tang, 'print', code, now), /已确认/);
  assert.throws(() => selfCheckIn(db, lin, 'film', film.code, now), /已确认/);
  cancel(db, lin, 'r1', now);
  assert.throws(() => selfCheckIn(db, lin, 'print', code, now), /已确认/);
  assert.equal(selfCheckIn(db, zhou, 'print', code, now).id, 'r3');
});

test('更换后的旧码、到期的码和已关闭的签到均无法使用', () => {
  const db = seed();
  const first = openSelfCheckIn(db, staff, 'print', now);
  const second = openSelfCheckIn(db, staff, 'print', now + 1000);
  assert.notEqual(first.code, second.code);
  assert.throws(() => selfCheckIn(db, lin, 'print', first.code, now + 2000), /已更新/);
  assert.throws(() => selfCheckIn(db, lin, 'print', second.code, second.expiresAt), /已经结束/);
  closeSelfCheckIn(db, staff, 'print');
  assert.throws(() => selfCheckIn(db, lin, 'print', second.code, now + 2000), /已经结束/);
  assert.equal(activeRegistration(db, 'print', lin.id).checkedInAt, null);
});

test('扩容按原顺位记录多人递补，后续取消仍保留记录', () => {
  const db = seed();
  const event = db.events.find(item => item.id === 'print');
  const waiting = queue(db, event.id);
  saveEvent(db, organizer, { ...event, capacity: 4 }, now);
  assert.deepEqual(waiting.map(row => row.promotion), [1, 2].map(rank =>
    ({ reason: 'expansion', rank, at: new Date(now).toISOString() })));
  cancel(db, zhou, 'r3', now + 1000);
  assert.equal(waiting[0].promotion.rank, 1);
  assert.equal(db.registrations.filter(row => row.promotion).length, 2);
});

test('直接审核不记递补，取消释放名额只记录一次', () => {
  const db = seed();
  assert.equal(review(db, organizer, 'r5', 'approve', now).promotion, undefined);
  cancel(db, lin, 'r1', now);
  assert.throws(() => cancel(db, lin, 'r1', now), /无法再次/);
  assert.deepEqual(db.registrations.filter(row => row.promotion).map(row => [row.studentId, row.promotion]),
    [['zhou', { reason: 'cancellation', rank: 1, at: new Date(now).toISOString() }]]);
});

const day = 24 * 60 * 60 * 1000;
const makeEvent = (id, offsetDays, extra = {}) => ({
  id, title: id, club: '测试社团', category: 'workshop', capacity: 2, location: '活动中心',
  description: '测试活动', status: 'published', ...extra,
  startsAt: new Date(now + offsetDays * day).toISOString(),
  deadline: new Date(now + offsetDays * day - 12 * 60 * 60 * 1000).toISOString(),
});
const filterDb = () => ({
  version: 1,
  events: [
    makeEvent('soon', 1),
    makeEvent('weekEdge', 7, { category: 'sport' }),
    makeEvent('month', 20),
    makeEvent('past', -1),
    makeEvent('full', 2),
    makeEvent('closed', 3, { status: 'closed' }),
    makeEvent('draft', 1, { status: 'draft' }),
  ],
  registrations: ['x', 'y'].map((studentId, index) => ({
    id: studentId, eventId: 'full', studentId, status: 'confirmed',
    createdAt: new Date(now - (10 - index) * 60_000).toISOString(), checkedInAt: null,
  })),
});

test('活动列表按时间窗口、报名状态、分类和关键词组合筛选', () => {
  const db = filterDb();
  const ids = rows => rows.map(event => event.id);
  assert.deepEqual(ids(filterEvents(db, {}, now)), ['past', 'soon', 'full', 'closed', 'weekEdge', 'month']);
  assert.deepEqual(ids(filterEvents(db, { time: 'week' }, now)), ['soon', 'full', 'closed', 'weekEdge']);
  assert.deepEqual(ids(filterEvents(db, { time: 'month' }, now)), ['soon', 'full', 'closed', 'weekEdge', 'month']);
  assert.deepEqual(ids(filterEvents(db, { availability: '报名中' }, now)), ['soon', 'weekEdge', 'month']);
  assert.deepEqual(ids(filterEvents(db, { availability: '可候补' }, now)), ['full']);
  assert.deepEqual(ids(filterEvents(db, { availability: '报名截止' }, now)), ['past', 'closed']);
  assert.deepEqual(ids(filterEvents(db, { time: 'week', availability: '报名中' }, now)), ['soon', 'weekEdge']);
  assert.deepEqual(ids(filterEvents(db, { category: 'sport' }, now)), ['weekEdge']);
  assert.deepEqual(ids(filterEvents(db, { query: '  测试社团 ' }, now)).length, 6);
  assert.equal(matchesTime({ startsAt: new Date(now).toISOString() }, 'week', now), false);
  assert.equal(matchesTime({ startsAt: new Date(now + 7 * day).toISOString() }, 'week', now), true);
  assert.equal(matchesTime({ startsAt: new Date(now + 7 * day + 1).toISOString() }, 'week', now), false);
});

test('我的报名按状态筛选，并按不同状态给出可执行操作', () => {
  const db = seed();
  const print = db.events.find(event => event.id === 'print');
  assert.deepEqual(studentRegistrations(db, lin.id).map(row => row.id), ['r5', 'r1']);
  assert.deepEqual(studentRegistrations(db, lin.id, 'pending').map(row => row.id), ['r5']);
  assert.deepEqual(studentRegistrations(db, lin.id, 'confirmed').map(row => row.id), ['r1']);
  assert.deepEqual(studentRegistrations(db, lin.id, 'waitlisted'), []);
  assert.equal(registrationNextStep(db, print, db.registrations[0], now).action, 'cancel');
  assert.match(registrationNextStep(db, print, db.registrations[0], now).text, /活动开始前可以取消/);
  assert.match(registrationNextStep(db, print, db.registrations[2], now).text, /候补第 1 位/);
  assert.match(registrationNextStep(db, print, db.registrations[3], now).text, /候补第 2 位/);
  assert.equal(registrationNextStep(db, print, db.registrations[2], now).action, 'cancel');

  cancel(db, lin, 'r1', now);
  const cancelled = registrationNextStep(db, print, db.registrations[0], now);
  assert.equal(cancelled.action, 'reapply');
  assert.match(cancelled.text, /已取消报名，报名仍开放/);
  apply(db, lin, 'print', now);
  const afterReapply = registrationNextStep(db, print, db.registrations[0], now);
  assert.equal(afterReapply.action, null);
  assert.match(afterReapply.text, /以最新一条记录为准/);

  const film = db.events.find(event => event.id === 'film');
  review(db, organizer, 'r5', 'reject', now, '请补充报名材料');
  assert.equal(registrationNextStep(db, film, db.registrations.find(row => row.id === 'r5'), now).action, 'reapply');
  apply(db, lin, 'film', now + 1000);
  assert.equal(registrationNextStep(db, film, db.registrations.find(row => row.id === 'r5'), now).action, null);
});

test('活动已开始、已签到或报名截止后不再提供取消与重新报名操作', () => {
  const db = seed();
  const print = db.events.find(event => event.id === 'print');
  const started = Date.parse(print.startsAt);
  assert.equal(registrationNextStep(db, print, db.registrations[0], started).action, null);
  assert.match(registrationNextStep(db, print, db.registrations[0], started).text, /活动已开始/);
  assert.equal(registrationNextStep(db, print, db.registrations[2], started).action, null);
  assert.match(registrationNextStep(db, print, db.registrations[2], started).text, /候补不再递补/);
  const film = db.events.find(event => event.id === 'film');
  assert.equal(registrationNextStep(db, film, db.registrations[4], Date.parse(film.startsAt)).action, null);
  assert.match(registrationNextStep(db, film, db.registrations[4], Date.parse(film.startsAt)).text, /不再处理/);
  assert.equal(registrationNextStep(db, undefined, db.registrations[0], now).action, null);

  checkIn(db, staff, 'r1', now);
  assert.equal(registrationNextStep(db, print, db.registrations[0], now).action, null);
  assert.match(registrationNextStep(db, print, db.registrations[0], now).text, /已签到/);

  const closed = seed();
  closeEvent(closed, organizer, 'film');
  review(closed, organizer, 'r5', 'reject', now, '请补充报名材料');
  const rejected = registrationNextStep(closed, closed.events.find(event => event.id === 'film'),
    closed.registrations.find(row => row.id === 'r5'), now);
  assert.equal(rejected.action, null);
  assert.match(rejected.text, /当前已不能重新报名/);
});
