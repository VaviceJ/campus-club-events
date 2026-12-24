import * as domain from './domain.js';
import { createSeed, people } from './seed.js';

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
