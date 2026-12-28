import { activeRegistration, eventAvailability, filterEvents, occupied, queue } from '../domain.js';
import { categories } from '../seed.js';
import { badge, button, empty, esc, formatDate, heading, href, icon, pillGroup, rowStatus } from '../ui.js';

const timeOptions = [['', '全部时间'], ['week', '7 天内'], ['month', '30 天内']];
const availabilityOptions = [['', '全部状态'], ['报名中', '报名中'], ['可候补', '可候补'], ['报名截止', '报名截止']];

function availabilityBadge(db, event) {
  const label = eventAvailability(db, event);
  return badge(label, { 报名中: 'green', 可候补: 'amber' }[label] ?? 'neutral');
}

const covers = {
  print: 'workshop',
  film: 'cinema',
  run: 'running',
  books: 'books',
  music: 'guitar',
  plant: 'plants',
};

export function cover(event, loading = 'lazy') {
  const photo = Object.hasOwn(covers, event.id) ? covers[event.id] + '.webp' : 'campus.jpg';
  return `<div class="cover"><img src="./assets/${photo}" alt="" loading="${loading}" decoding="async"></div>`;
}

function card(db, event) {
  return `<article class="event-card">
    <a class="card-link" href="${href('event', event.id)}" aria-label="查看 ${esc(event.title)}">
      ${cover(event)}
      <div class="card-body">
        <div class="card-kicker"><span>${categories[event.category].label} · ${esc(event.club)}</span>${availabilityBadge(db, event)}</div>
        <h3>${esc(event.title)}</h3>
        <p class="meta">${icon('calendar')}${formatDate(event.startsAt)}</p>
        <p class="meta">${icon('pin')}${esc(event.location)}</p>
        <div class="card-footer"><span class="meta">${icon('people')}${occupied(db, event.id)} / ${event.capacity} 人</span></div>
      </div>
    </a>
  </article>`;
}

export function discover(db, filters) {
  const matching = filterEvents(db, filters);
  const categoryOptions = [['', '全部活动'], ...Object.entries(categories).map(([id, category]) => [id, category.label])];
  const hasFilters = Boolean(filters.category || filters.query?.trim() || filters.time || filters.availability);
  return `<section class="hero" aria-labelledby="discover-title">
    <div class="hero-content">
      <h1 id="discover-title">校园活动<span>日历</span></h1>
      <p class="hero-copy">找一场感兴趣的活动，<br class="hero-break">和社团的同学碰个面。</p>
      <a class="hero-link" href="#/discover/list">浏览近期活动</a>
    </div>
    <figure class="hero-image">
      <img src="./assets/campus-hero.webp" alt="从空中俯瞰校舍和草坪上的校园活动摊位" fetchpriority="high" decoding="async">
    </figure>
  </section>
  <section class="event-section" id="event-list" aria-labelledby="event-list-title">
    <div class="section-title"><h2 id="event-list-title">近期活动</h2><span>${matching.length} 场活动</span></div>
    <div class="filters">
      <div class="filter-groups">
        ${pillGroup('分类', 'category', categoryOptions, filters.category ?? '')}
        ${pillGroup('时间', 'time', timeOptions, filters.time ?? '')}
        ${pillGroup('报名状态', 'availability', availabilityOptions, filters.availability ?? '')}
      </div>
      <form id="search" class="search">${icon('search')}
        <input name="query" aria-label="搜索活动" placeholder="搜索活动或社团" value="${esc(filters.query)}">
        <button class="text-button" type="submit">搜索</button>
      </form>
    </div>
    ${matching.length ? `<div class="card-grid">${matching.map(event => card(db, event)).join('')}</div>`
      : empty('没有匹配的活动', hasFilters ? '试试调整时间、报名状态或关键词，或清除全部筛选。' : '活动正在筹备中，稍后再来看看。',
        hasFilters ? button('清除全部筛选', 'clear-filters', '') : '')}
  </section>`;
}

export function detail(db, event, actor) {
  if (!event || (event.status === 'draft' && actor.role !== 'organizer')) {
    return empty('找不到这个活动', '请返回活动列表。', '<a class="button primary" href="#/discover">浏览活动</a>');
  }
  const row = activeRegistration(db, event.id, actor.id);
  const label = eventAvailability(db, event);
  const canApply = actor.role === 'student' && !row && ['报名中', '可候补'].includes(label);
  const past = actor.role === 'student'
    ? db.registrations.filter(item => item.eventId === event.id && item.studentId === actor.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
    : undefined;
  const retryHint = canApply && past && ['cancelled', 'rejected'].includes(past.status)
    ? `上次报名${past.status === 'cancelled' ? '已取消' : '未通过'}，可以重新提交。` : '';
  const waiting = row?.status === 'waitlisted' ? queue(db, event.id).findIndex(item => item.id === row.id) + 1 : 0;
  return `<a class="back-link" href="#/discover">返回活动列表</a>
  ${heading(event.title, event.club)}
  <div class="detail-grid">
    <article class="panel detail-panel">${cover(event, 'eager')}
      <div class="panel-body"><h2>活动介绍</h2><p class="description">${esc(event.description)}</p></div>
    </article>
    <aside class="panel panel-body">
      <div class="section-title"><h2>活动信息</h2>${availabilityBadge(db, event)}</div>
      <dl class="facts">
        <dt>活动时间</dt><dd>${formatDate(event.startsAt)}</dd>
        <dt>报名截止</dt><dd>${formatDate(event.deadline)}</dd>
        <dt>活动地点</dt><dd>${esc(event.location)}</dd>
        <dt>已确认人数</dt><dd>${occupied(db, event.id)} / ${event.capacity} 人</dd>
      </dl>
      ${row ? `<p>我的报名 ${rowStatus(row)}${waiting ? ` · 候补第 ${waiting} 位` : ''}</p>
        <a class="button secondary" href="#/mine">查看我的报名</a>` : ''}
      ${canApply ? `${button(label === '可候补' ? '申请候补' : '提交报名', 'apply', event.id, 'primary')}
        <p class="hint">提交后由社团组织者审核。${label === '可候补' ? '通过审核后进入候补队列。' : ''}${retryHint}</p>` : ''}
      ${actor.role === 'organizer' ? `<a class="button primary" href="${href('review', event.id)}">管理报名</a>` : ''}
      ${actor.role === 'staff' ? '<p class="hint">可切换到学生身份体验报名。</p>' : ''}
    </aside>
  </div>`;
}
