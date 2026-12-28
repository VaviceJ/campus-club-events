# 校集 · 校园社团活动报名与签到平台

Web 编程期末大作业，题目Ⅰ完整型 Web 应用。学生浏览并报名，组织者发布活动与审核，工作人员按确认名单签到。名额满后通过审核的学生进入候补，确认报名取消后系统按申请顺序递补，签到名单随之更新。

## 本地运行

安装 **Node.js 20 或以上版本**。在项目目录打开 PowerShell 或终端。

```sh
git clone https://github.com/VaviceJ/campus-club-events.git
cd campus-club-events
node scripts/serve.mjs
```

已拿到本地项目文件的成员可直接运行最后一行。浏览器打开 [本地预览](http://127.0.0.1:4173/)。

运行环境为原生 HTML、CSS 和 JavaScript ES Modules。基础版的运行与构建均无需安装 npm 包。右上角可切换预设身份，底部可重置演示数据。演示账号与业务数据为虚拟样例。数据保存在当前浏览器与站点地址下，刷新后保留，同源标签页共享，换浏览器或设备会得到独立数据。身份切换用于课程演示。

## 两条演示流程

1. **发布 → 报名 → 审核。** 切到「社团组织者」，创建并发布一场活动。切到学生「林知夏」，在发现活动页打开该活动并提交报名。切回组织者，在活动管理中打开报名名单并点击「通过」。学生在「我的报名」看到「报名成功」。
2. **释放名额 → 候补补位 → 签到。** 重置后，「周末版画工作坊」有两名已确认学生，周予安与唐雨禾依次候补。林知夏在「我的报名」取消该活动后，周予安自动补位。切到「签到工作人员」，在该活动名单中给周予安签到。切到组织者，在活动的报名管理页查看出勤记录。

### 二维码自助签到

1. 在「签到台」选择活动并点击「发起二维码签到」。二维码和 6 位签到码有效 10 分钟，工作人员可更换或提前结束。
2. 点击「打开学生签到页」，在新标签页选择已确认报名的学生身份，再点「确认签到」。学生也可以从顶部「活动签到」进入对应活动，手动输入签到码。
3. 回到工作人员标签页，签到名单和应到、已签到、未签到人数会同步更新。已有的人工签到入口仍可使用。

二维码编码的是学生签到页链接，由 [uqr 0.1.2](https://github.com/unjs/uqr) 在浏览器生成（[MIT 许可](src/vendor/uqr-LICENSE.txt)）。当前 Mock API 的签到会话和报名记录由同一浏览器、同一站点的标签页共享。手机跨设备扫码并实时汇总需要接入共享数据服务。

### 签到名单筛选与出勤导出

签到台顶部显示应到、已签到、未签到和出勤率。名单可按「全部 / 已签到 / 未签到」切换，并与姓名搜索叠加；筛选只改变列表显示，不改变报名记录。点击「导出出勤记录」会把当前活动的完整确认名单导出为 CSV（UTF-8 带 BOM，可直接用 Excel 打开），列为序号、姓名、报名时间、签到状态和签到时间，顺序与名单一致。已签到的同学在名单中不再显示签到入口，重复签到由领域规则拒绝。

| 成员 | 业务模块 | 代码入口 |
| --- | --- | --- |
| A | 活动创建、草稿、编辑和发布 | `src/features/manage.js` 的活动表单与活动清单 |
| B | 活动浏览、报名、取消和个人报名记录 | `src/features/discover.js`、`src/features/registrations.js` |
| C | 报名审核、名额和候补递补 | `src/features/manage.js` 的审核页、`src/domain.js` |
| D | 签到名单、现场签到和出勤 | `src/features/attendance.js`、`src/domain.js` 的签到规则 |

认领模块、确定跨模块工程任务和审查范围时，请看 [四人协作与交接指南](docs/TEAM.md)。其中也记录了数据模型、候补规则和参考项目。

## 检查、构建与预览

```sh
node scripts/check.mjs
node --test tests/domain.test.mjs
node scripts/build.mjs
node scripts/serve.mjs --dist
```

在启动构建预览前，用 `Ctrl+C` 停止同一端口上的开发服务。默认端口为 4173，可通过环境变量 `PORT` 修改。构建产物在 `dist/`，可部署到支持静态文件的服务。路由使用 URL hash，支持部署到仓库子路径。在线地址确定后填入本 README 和团队项目文档。

浏览器自动化需要安装 playwright-core 和本机 Chrome。安装依赖后，脚本会自动启停临时服务。

```sh
npm install --no-save --package-lock=false playwright-core@1.57.0
node tests/browser.mjs
```

Windows 上可在启动浏览器脚本前用 `$env:BROWSER_CHANNEL = 'msedge'` 改用 Edge；本机已装 Chromium 时可用 `BROWSER_PATH` 指定可执行文件，例如 `BROWSER_PATH=/usr/local/bin/chromium node tests/browser.mjs`。
