import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { startServer } from '../scripts/serve.mjs';

const server = await startServer(0);
let browser;
try {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1360, height: 1000 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const origin = `http://127.0.0.1:${server.address().port}/`;
  const as = id => page.getByLabel('演示身份').selectOption(id);
  const click = name => page.getByRole('button', { name, exact: true }).click();
  const visible = locator => locator.waitFor({ state: 'visible' });

  await page.goto(origin);
  await visible(page.getByRole('heading', { name: '近期活动' }));
  assert.equal(await page.locator('.event-card').count(), 6);

  await click('可候补');
  await visible(page.getByRole('heading', { name: '周末版画工作坊' }));
  assert.equal(await page.locator('.event-card').count(), 1);
  await click('全部状态');
  await click('7 天内');
  await click('运动');
  await visible(page.getByRole('heading', { name: '沿湖晨跑计划' }));
  assert.equal(await page.locator('.event-card').count(), 1);
  await click('报名截止');
  await visible(page.getByRole('heading', { name: '没有匹配的活动' }));
  assert.equal(await page.locator('.event-card').count(), 0);
  await click('清除全部筛选');
  await visible(page.getByRole('heading', { name: '近期活动' }));
  assert.equal(await page.locator('.event-card').count(), 6);
  assert.equal(await page.locator('[data-filter="time"][aria-pressed="true"]').innerText(), '全部时间');

  // 电影活动已预置陈一诺的待审核申请，使用尚未申请的音乐会验证新报名。
  await as('chen');
  await page.getByRole('heading', { name: '近期活动' }).waitFor();
  await page.getByRole('link', { name: '查看 午后不插电音乐会' }).click();
  await visible(page.getByRole('heading', { name: '午后不插电音乐会' }));
  await click('提交报名');
  await visible(page.getByText('待审核', { exact: true }));
  await page.getByRole('link', { name: '我的报名', exact: true }).click();
  await visible(page.getByRole('heading', { name: '我的报名' }));

  const rows = page.locator('.result-row');
  assert.equal(await rows.count(), 5);
  const musicRow = rows.filter({ hasText: '午后不插电音乐会' });
  await visible(musicRow.getByText('待审核', { exact: true }));
  await visible(musicRow.getByText(/等待组织者审核，审核前可以取消申请/));

  const mineFilters = page.locator('.list-filters');
  await mineFilters.getByRole('button', { name: '待审核', exact: true }).click();
  await visible(page.getByText('共 3 条（全部 5 条）'));
  assert.equal(await rows.count(), 3);
  assert.equal(await rows.first().getByText('待审核', { exact: true }).count(), 1);
  await mineFilters.getByRole('button', { name: '报名成功', exact: true }).click();
  await visible(page.getByText('共 2 条（全部 5 条）'));
  assert.equal(await rows.count(), 2);
  await visible(page.getByText(/已占用名额，活动开始前可以取消/).first());
  await mineFilters.getByRole('button', { name: '候补中', exact: true }).click();
  await visible(page.getByRole('heading', { name: '没有符合条件的报名记录' }));
  await click('清除状态筛选');
  await visible(page.getByText('共 5 条'));

  await rows.filter({ hasText: '午后不插电音乐会' }).getByRole('button', { name: '取消报名' }).click();
  await click('确认');
  await visible(rows.filter({ hasText: '午后不插电音乐会' }).getByText('已取消', { exact: true }));
  await visible(rows.filter({ hasText: '午后不插电音乐会' }).getByText(/已取消报名，报名仍开放，可以重新提交报名/));
  await rows.filter({ hasText: '午后不插电音乐会' }).getByRole('button', { name: '重新报名' }).click();
  await visible(page.getByRole('status').getByText('报名已重新提交，请等待审核。'));
  const musicRows = rows.filter({ hasText: '午后不插电音乐会' });
  assert.equal(await musicRows.count(), 2);
  assert.equal(await musicRows.getByText('待审核', { exact: true }).count(), 1);
  assert.equal(await musicRows.getByText('已取消', { exact: true }).count(), 1);
  assert.equal(await musicRows.getByRole('button', { name: '重新报名' }).count(), 0);
  await visible(page.getByText(/已重新提交报名，请以最新一条记录为准/));

  await as('organizer');
  await visible(page.getByRole('heading', { name: '活动管理' }));
  await visible(page.getByText('共 6 场', { exact: true }));
  await as('staff');
  await visible(page.getByRole('heading', { name: '签到台' }));
  await page.getByLabel('搜索名单').fill('不存在');
  await click('搜索');
  await visible(page.getByRole('heading', { name: '没有匹配的同学' }));
  await click('清除搜索');
  await visible(page.locator('.result-row').first());

  assert.deepEqual(errors, []);
  console.log('B 模块浏览器脚本通过。验证活动时间/状态筛选、我的报名状态筛选与后续操作、空状态与后台列表反馈。');
} finally {
  await browser?.close();
  server.close();
}
