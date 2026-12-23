export const categories = {
  workshop: { label: '工作坊' },
  culture: { label: '文艺' },
  sport: { label: '运动' },
  service: { label: '志愿服务' },
};

export const people = [
  { id: 'lin', name: '林知夏', role: 'student', number: '20240001', college: '计算机学院', major: '软件工程', grade: '2024级', bio: '喜欢用相机记录校园生活，最近想试试手工版画。' },
  { id: 'chen', name: '陈一诺', role: 'student', number: '20240002', college: '艺术学院', major: '视觉传达设计', grade: '2024级', bio: '平时做海报和插画，也喜欢参加校园跑团。' },
  { id: 'zhou', name: '周予安', role: 'student', number: '20240003', college: '文学学院', major: '汉语言文学', grade: '2024级', bio: '喜欢读诗和弹吉他，想把喜欢的诗句做成版画书签。' },
  { id: 'tang', name: '唐雨禾', role: 'student', number: '20240004', college: '外语学院', major: '英语', grade: '2024级', bio: '喜欢旅行和手账，希望认识一起参加手工活动的朋友。' },
  { id: 'organizer', name: '社团组织者', role: 'organizer' },
  { id: 'staff', name: '签到工作人员', role: 'staff' },
];

const eventRows = [
  ['print', '周末版画工作坊', '视觉艺术社', 'workshop', 2, '大学生活动中心 203', 2, 14,
    '从画稿到拓印，亲手做一张专属版画。社团将提供材料与工具，零基础也可以参加。'],
  ['film', '草地电影放映夜', '光影电影社', 'culture', 60, '图书馆前草坪', 3, 19,
    '在草坪上一起看电影。欢迎带上坐垫，并提前十分钟到场。'],
  ['run', '沿湖晨跑计划', '校园跑团', 'sport', 32, '体育馆东门', 5, 7,
    '沿湖轻松慢跑，按配速分组。请穿适合跑步的鞋，活动结束后一起拉伸。'],
  ['books', '旧书交换小站', '青年志愿者协会', 'service', 16, '学生服务中心大厅', 7, 14,
    '带一本闲置的书，认识同样喜欢阅读的同学。志愿者将协助归类和交换。'],
  ['music', '午后不插电音乐会', '校园音乐社', 'culture', 48, '艺术楼小剧场', 9, 15,
    '听社团成员带来的不插电演奏。演出含中场休息，欢迎提前到场选座。'],
  ['plant', '把春天种进花盆', '校园绿色协会', 'workshop', 24, '生态园玻璃温室', 11, 10,
    '一起体验盆栽制作，认识适合在宿舍养护的植物，并带走你亲手制作的小盆栽。'],
];

export function createSeed(now = new Date()) {
  const events = eventRows.map(([id, title, club, category, capacity, location, days, hour, description]) => {
    const start = new Date(now);
    start.setDate(start.getDate() + days);
    start.setHours(hour, 0, 0, 0);
    const deadline = new Date(start.getTime() - 12 * 60 * 60 * 1000);
    return {
      id, title, club, category, capacity, location, description,
      startsAt: start.toISOString(), deadline: deadline.toISOString(), status: 'published',
    };
  });
  const registrations = [
    ['r1', 'print', 'lin', 'confirmed'],
    ['r2', 'print', 'chen', 'confirmed'],
    ['r3', 'print', 'zhou', 'waitlisted'],
    ['r4', 'print', 'tang', 'waitlisted'],
    ['r5', 'film', 'lin', 'pending'],
    ['r6', 'run', 'chen', 'confirmed'],
  ].map(([id, eventId, studentId, status], index) => ({
    id, eventId, studentId, status, createdAt: new Date(now.getTime() - (20 - index) * 60_000).toISOString(),
    checkedInAt: null,
  }));
  addPendingExamples({ events, registrations }, now.getTime());
  return { version: 1, pendingExamples: true, events, registrations, demoHistoryVersion: 1, archive: demoHistory(now) };
}

export function addPendingExamples(db, now) {
  const samples = [['film', 'chen'], ['film', 'zhou'], ['film', 'tang'], ['books', 'zhou'], ['books', 'chen']];
  samples.forEach(([eventId, studentId], index) => {
    const event = db.events.find(item => item.id === eventId);
    if (event?.status !== 'published' || Date.parse(event.deadline) <= now) return;
    if (db.registrations.some(row => row.eventId === eventId && row.studentId === studentId)) return;
    db.registrations.push({ id: `demo-${eventId}-${studentId}`, eventId, studentId, status: 'pending',
      createdAt: new Date(now - (10 - index) * 60000).toISOString(), checkedInAt: null });
  });
}

export function demoHistory(now = new Date()) {
  return [
    ['lin', '校园摄影分享会', 'confirmed', true],
    ['lin', '旧书交流会', 'cancelled', false],
    ['zhou', '吉他体验课', 'confirmed', true],
    ['lin', '湖畔读书会', 'confirmed', false],
    ['zhou', '诗歌朗读会', 'confirmed', true],
    ['zhou', '校园写生课', 'confirmed', false],
    ['zhou', '手工装帧课', 'confirmed', true],
    ['zhou', '古诗词赏析', 'confirmed', true],
    ['chen', '海报设计沙龙', 'confirmed', true],
    ['chen', '城市速写课', 'confirmed', true],
  ].map(([studentId, title, status, attended], index) => {
    const end = now.getTime() - (index + 1) * 86400000;
    return { studentId, title, status, endsAt: new Date(end).toISOString(),
      checkedInAt: attended ? new Date(end - 3600000).toISOString() : null };
  });
}
