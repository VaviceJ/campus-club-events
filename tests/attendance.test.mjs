import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attendanceRows, attendanceSummary, cancel, checkIn } from '../src/domain.js';
import { csvName, rosterCsv } from '../src/export.js';
import { createSeed, people } from '../src/seed.js';

const now = new Date('2026-12-14T02:00:00Z').getTime();
const [lin, chen, zhou, , , staff] = people;
const seed = () => createSeed(new Date(now));

test('签到名单按已签到、未签到筛选，统计随签到更新', () => {
  const db = seed();
  assert.deepEqual(attendanceRows(db, 'print').map(row => row.studentId), [lin.id, chen.id]);
  assert.deepEqual(attendanceSummary(attendanceRows(db, 'print')),
    { expected: 2, present: 0, absent: 2, rate: 0 });
  checkIn(db, staff, 'r1', now);
  assert.deepEqual(attendanceRows(db, 'print', 'present').map(row => row.id), ['r1']);
  assert.deepEqual(attendanceRows(db, 'print', 'absent').map(row => row.id), ['r2']);
  assert.deepEqual(attendanceSummary(attendanceRows(db, 'print')),
    { expected: 2, present: 1, absent: 1, rate: 50 });
});

test('空名单与全部签到时出勤率为 0 和 100，非整数出勤率四舍五入', () => {
  const db = seed();
  assert.deepEqual(attendanceSummary(attendanceRows(db, 'music')),
    { expected: 0, present: 0, absent: 0, rate: 0 });
  checkIn(db, staff, 'r1', now);
  checkIn(db, staff, 'r2', now);
  assert.equal(attendanceSummary(attendanceRows(db, 'print')).rate, 100);
  assert.equal(attendanceSummary([{ checkedInAt: 'x' }, { checkedInAt: null }, { checkedInAt: null }]).rate, 33);
});

test('候补与已取消报名不进名单，递补后名单跟随更新', () => {
  const db = seed();
  assert.deepEqual(attendanceRows(db, 'print').map(row => row.studentId), [lin.id, chen.id]);
  cancel(db, lin, 'r1', now);
  assert.deepEqual(attendanceRows(db, 'print').map(row => row.studentId), [chen.id, zhou.id]);
  assert.throws(() => checkIn(db, staff, 'r1', now), /已确认/);
  assert.deepEqual(attendanceRows(db, 'print', 'absent').map(row => row.id), ['r2', 'r3']);
});

test('出勤记录导出为带表头的逐行记录，含逗号的姓名被引号包裹', () => {
  const db = seed();
  checkIn(db, staff, 'r1', now);
  const lines = rosterCsv(attendanceRows(db, 'print')).split('\r\n');
  assert.equal(lines[0], '序号,姓名,报名时间,签到状态,签到时间');
  assert.equal(lines.length, 3);
  assert.match(lines[1], /^1,林知夏,.+已签到,/);
  assert.match(lines[2], /^2,陈一诺,.+未签到,$/);
  assert.match(rosterCsv([{ studentId: 'a,b', createdAt: new Date(now).toISOString(), checkedInAt: null }]),
    /"a,b"/);
});

test('导出文件名为活动标题加日期，标题中的非法字符被去掉', () => {
  assert.equal(csvName({ title: '周末/版画:工作坊' }, new Date('2026-12-24T02:00:00Z')),
    '周末版画工作坊-出勤记录-2026-12-24.csv');
});
