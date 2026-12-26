import * as domain from './domain.js';
import { addPendingExamples, createSeed, demoHistory, people } from './seed.js';

export const storageKey = 'campus-club-events:v1';
const operations = {
  saveEvent: domain.saveEvent, closeEvent: domain.closeEvent, apply: domain.apply,
  review: domain.review, cancel: domain.cancel, checkIn: domain.checkIn,
  openSelfCheckIn: domain.openSelfCheckIn, closeSelfCheckIn: domain.closeSelfCheckIn,
  selfCheckIn: domain.selfCheckIn,
};

function readDatabase() {
  const raw = localStorage.getItem(storageKey);
  if (!raw) {
    const initial = createSeed();
    localStorage.setItem(storageKey, JSON.stringify(initial));
    return initial;
  }
  const db = JSON.parse(raw);
  if (db.version !== 1 || !Array.isArray(db.events) || !Array.isArray(db.registrations)) {
    throw new Error('本地演示数据格式异常，请重置数据。');
  }
  // 旧演示库没有归档编号，按学生和活动名补齐样例，保留原记录。
  if (!db.demoHistoryVersion) {
    db.demoHistoryVersion = 1;
    const archive = db.archive ?? [];
    db.archive = archive.concat(demoHistory().filter(sample => !archive.some(row =>
      row.studentId === sample.studentId && row.title === sample.title)));
  }
  if (!db.pendingExamples) {
    addPendingExamples(db, Date.now());
    db.pendingExamples = true;
  }
  return db;
}

function write(update) {
  return navigator.locks
    ? navigator.locks.request(storageKey, update)
    : Promise.resolve().then(update);
}

// 页面只依赖该异步接口。接真实后端时可在此替换为 fetch。
export const api = {
  async snapshot() {
    return readDatabase();
  },
  async perform(action, actorId, ...args) {
    if (!Object.hasOwn(operations, action)) throw new Error('未知的业务操作。');
    return write(() => {
      const db = readDatabase();
      const actor = people.find(person => person.id === actorId);
      const result = operations[action](db, actor, ...args);
      localStorage.setItem(storageKey, JSON.stringify(db));
      return result;
    });
  },
  async reset() {
    return write(() => localStorage.setItem(storageKey, JSON.stringify(createSeed())));
  },
};
