import { formatDate, studentName } from './ui.js';

const unsafeName = /[\\/:*?"<>|]/g;

// 文件名保留活动标题，去掉文件系统不接受的字符。
export const csvName = (event, now = new Date()) =>
  `${event.title.replace(unsafeName, '').trim()}-出勤记录-${now.toISOString().slice(0, 10)}.csv`;

const cell = value => {
  const text = String(value ?? '');
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

// 纯函数，便于单元测试；顺序与签到名单一致（按报名时间）。
export function rosterCsv(rows) {
  const header = ['序号', '姓名', '报名时间', '签到状态', '签到时间'];
  const lines = rows.map((row, index) => [
    index + 1, studentName(row.studentId), formatDate(row.createdAt),
    row.checkedInAt ? '已签到' : '未签到', row.checkedInAt ? formatDate(row.checkedInAt) : '',
  ]);
  return [header, ...lines].map(fields => fields.map(cell).join(',')).join('\r\n');
}

export function saveCsv(filename, csv) {
  const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
