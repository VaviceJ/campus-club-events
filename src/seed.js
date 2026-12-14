export const categories = {
  workshop: { label: '工作坊', art: '✳' },
  culture: { label: '文艺', art: '✦' },
  sport: { label: '运动', art: '◉' },
  service: { label: '志愿服务', art: '✿' },
};

export const people = [
  { id: 'lin', name: '林知夏', role: 'student' },
  { id: 'chen', name: '陈一诺', role: 'student' },
  { id: 'zhou', name: '周予安', role: 'student' },
  { id: 'tang', name: '唐雨禾', role: 'student' },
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
  return { version: 1, events, registrations };
}
