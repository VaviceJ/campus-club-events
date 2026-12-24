import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { startServer } from '../scripts/serve.mjs';

const server = await startServer(0);
let browser;
try {
  browser = await chromium.launch(process.env.BROWSER_PATH
    ? { executablePath: process.env.BROWSER_PATH }
    : { channel: process.env.BROWSER_CHANNEL || 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1360, height: 920 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const origin = `http://127.0.0.1:${server.address().port}/`;
  const as = id => page.getByLabel('演示身份').selectOption(id);
  const click = name => page.getByRole('button', { name, exact: true }).click();
  const visible = locator => locator.waitFor({ state: 'visible' });

  await page.goto(origin);
  await visible(page.getByRole('heading', { name: '近期活动' }));
  assert.equal(await page.locator('.event-card').count(), 6);
  const photos = await page.locator('.hero-image img, .event-card img').evaluateAll(async images => {
    for (const image of images) image.loading = 'eager';
    await Promise.all(images.map(image => image.decode()));
    return images.map(image => image.naturalWidth);
  });
  assert.equal(photos.length, 7);
  assert.ok(photos.every(width => width >= 400));
  await page.getByRole('button', { name: '运动', exact: true }).click();
  await visible(page.getByRole('link', { name: '查看 沿湖晨跑计划' }));
  assert.equal(await page.locator('.event-card').count(), 1);

  await as('organizer');
  await page.getByRole('link', { name: '创建活动' }).click();
  await page.getByLabel('活动名称').fill('测试体验活动');
  await page.getByLabel('主办社团').fill('测试社团');
  await page.getByLabel('活动地点').fill('测试教室');
  await page.getByLabel('活动介绍').fill('通过浏览器脚本验证发布到报名的完整流程。');
  await click('发布活动');
  await visible(page.getByRole('heading', { name: '测试体验活动' }));
  const createdRoute = new URL(page.url()).hash.replace('/review/', '/event/');
  await as('lin');
  await page.getByRole('heading', { name: '近期活动' }).waitFor();
  await page.goto(origin + createdRoute);
  await click('提交报名');
  await visible(page.getByText('待审核', { exact: true }));
  await as('organizer');
  await page.goto(origin + createdRoute.replace('/event/', '/review/'));
  await click('通过');
  await visible(page.getByText('报名成功', { exact: true }));
  await as('lin');
  await page.getByRole('link', { name: '我的报名' }).click();
  await visible(page.locator('.result-row').filter({ hasText: '测试体验活动' }).getByText('报名成功'));

  const printRow = page.locator('.result-row').filter({ hasText: '周末版画工作坊' });
  await printRow.getByRole('button', { name: '取消报名' }).click();
  await click('确认');
  await visible(printRow.getByText('已取消', { exact: true }));
  await as('zhou');
  await page.getByRole('link', { name: '我的报名' }).click();
  await visible(printRow.getByText('报名成功', { exact: true }));

  await as('staff');
  const roster = page.locator('.result-row');
  await visible(roster.filter({ hasText: '周予安' }));
  assert.equal(await roster.filter({ hasText: '林知夏' }).count(), 0);
  assert.equal(await roster.filter({ hasText: '唐雨禾' }).count(), 0);
  await roster.filter({ hasText: '周予安' }).getByRole('button', { name: '确认签到' }).click();
  await visible(roster.filter({ hasText: '周予安' }).getByText('已签到', { exact: true }));
  await page.reload();
  await visible(roster.filter({ hasText: '周予安' }).getByText('已签到', { exact: true }));

  const statistics = page.getByRole('region', { name: '签到统计' });
  assert.deepEqual(await statistics.locator('strong').allTextContents(), ['2', '1', '1', '50%']);
  assert.equal(await roster.filter({ hasText: '周予安' }).getByRole('button', { name: '确认签到' }).count(), 0);
  await click('未签到');
  await page.waitForSelector('.result-row:has-text("周予安")', { state: 'detached' });
  await visible(roster.filter({ hasText: '陈一诺' }));
  await click('已签到');
  await page.waitForSelector('.result-row:has-text("陈一诺")', { state: 'detached' });
  assert.equal(await roster.count(), 1);
  const [download] = await Promise.all([page.waitForEvent('download'), click('导出出勤记录')]);
  assert.match(download.suggestedFilename(), /^周末版画工作坊-出勤记录-\d{4}-\d{2}-\d{2}\.csv$/);
  const csvLines = (await readFile(await download.path(), 'utf8')).trim().split('\r\n');
  assert.equal(csvLines[0], '序号,姓名,报名时间,签到状态,签到时间');
  assert.equal(csvLines.length, 3);
  assert.match(csvLines[1], /^1,陈一诺,.+,未签到,$/);
  assert.match(csvLines[2], /^2,周予安,.+,已签到,.+$/);
  await visible(page.getByRole('status').getByText('已导出「周末版画工作坊」的 2 条出勤记录。'));
  await click('全部');
  await visible(roster.filter({ hasText: '陈一诺' }));

  await as('organizer');
  await page.getByRole('link', { name: '周末版画工作坊' }).click();
  await visible(roster.filter({ hasText: '周予安' }).getByText(/已签到 ·/));

  await as('staff');
  await click('发起二维码签到');
  await visible(page.getByRole('img', { name: '活动签到二维码' }));
  assert.deepEqual(await statistics.locator('strong').allTextContents(), ['2', '1', '1', '50%']);
  const popup = page.waitForEvent('popup');
  await page.getByRole('link', { name: '打开学生签到页' }).click();
  const student = await popup;
  student.on('pageerror', error => errors.push(error.message));
  await visible(student.getByRole('heading', { name: '当前身份暂无签到资格' }));
  await student.getByLabel('演示身份').selectOption('chen');
  const input = student.getByRole('textbox', { name: '签到码' });
  await visible(input);
  const code = await input.inputValue();
  assert.match(code, /^\d{6}$/);
  assert.equal(new URL(student.url()).hash, `#/checkin/print/${code}`);
  await input.fill('000000');
  await student.getByRole('button', { name: '确认签到' }).click();
  await visible(student.getByRole('alert').getByText(/签到码有误/));
  await student.getByRole('link', { name: '活动签到', exact: true }).click();
  const studentPrint = student.locator('.result-row').filter({ hasText: '周末版画工作坊' });
  await studentPrint.getByRole('link', { name: '去签到' }).click();
  await input.fill(code);
  await student.getByRole('button', { name: '确认签到' }).click();
  await visible(student.getByRole('heading', { name: '已签到', exact: true }));
  await visible(roster.filter({ hasText: '陈一诺' }).getByText('已签到', { exact: true }));
  assert.deepEqual(await statistics.locator('strong').allTextContents(), ['2', '2', '0', '100%']);
  await click('未签到');
  await visible(page.getByRole('heading', { name: '全部同学都已签到' }));
  await click('全部');
  await visible(roster.filter({ hasText: '陈一诺' }));
  await click('结束自助签到');
  await visible(page.getByRole('button', { name: '发起二维码签到' }));
  await student.close();

  await page.setViewportSize({ width: 390, height: 840 });
  await page.getByRole('link', { name: '发现活动' }).click();
  await visible(page.getByRole('heading', { name: '近期活动' }));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await click('重置演示数据');
  await click('确认');
  await visible(page.getByRole('status').getByText('演示数据已重置。'));
  assert.equal(await page.getByLabel('演示身份').inputValue(), 'lin');
  assert.deepEqual(errors, []);
  console.log('浏览器脚本通过。验证发布、报名审核、候补递补、人工与自助签到、名单筛选与出勤统计、出勤记录导出、持久化及移动端布局。');
} finally {
  await browser?.close();
  server.close();
}
