# 四人协作与交接指南

## 认领分工

| 成员 | 模块交付 | 跨模块工程任务建议 | 审查建议 |
| --- | --- | --- | --- |
| A | 迭代活动表单、发布规则和活动管理 | 路由和页面组织 | B 的浏览、报名入口与活动展示 |
| B | 迭代报名反馈、候补位置、取消和历史记录 | Mock API 请求层与错误反馈 | C 的审核及候补状态 |
| C | 迭代审核、队列与名额分配、补齐边界用例 | 公共状态组件与领域规则 | D 的签到资格和出勤统计 |
| D | 迭代名单筛选、现场核验、出勤查询 | 浏览器测试设施和构建部署 | A 的发布流程与数据校验 |

分工确认后把 A–D 改为成员名字。每个人保留自己负责模块的提交、审查记录和验证结果。

## GitHub 协作

1. 仓库成员接受邀请后，各自克隆项目并按 README 跑通两条演示流程。
2. 从最新的 `main` 新建工作分支，例如 `feat/activity-editor`、`feat/student-registration`、`feat/waitlist` 或 `feat/checkin`。
3. 每次提交说明业务行为。发 Pull Request 时写清修改范围、操作验证步骤和实际测试结果，邀请负责相关模块的成员审查。
4. 改动状态名、业务接口或种子数据时，在 Pull Request 里说明影响的模块，并同步更新此文档与测试。
5. 合并前运行语法与基础格式检查、单元测试和浏览器脚本。使用同一份演示数据重新走通受影响的业务流程。

## 数据与代码结构

```text
public/              页面入口、样式和图片
src/app.js           页面路由、角色切换、表单与业务操作
src/features/       发现活动、报名、活动管理、签到页面
src/api.js           统一的异步 Mock API
src/domain.js        角色、日期、名额、状态和签到规则
src/seed.js          演示用户、六场活动和初始报名
tests/               单元测试与浏览器流程脚本
scripts/             本地服务、构建和静态检查
```

页面从 `api.snapshot()` 读取数据，通过 `api.perform(action, actorId, ...args)` 提交操作。领域函数在一次写入内处理取消与递补，最后一次性写回本地数据。同一浏览器支持 Web Locks 时，同源标签页的写入会排队。签到列表从已确认报名记录推导，签到时间保存在对应报名记录中。

活动字段包含 ID、标题、社团、分类、地点、时间、报名截止、名额、介绍及状态。报名记录使用活动 ID 和学生 ID 关联，保存申请时间、报名状态及签到时间。报名状态如下。

| 状态 | 含义与后续动作 |
| --- | --- |
| `pending` | 待审核。学生可以取消，组织者可以通过或拒绝 |
| `confirmed` | 占用名额。未签到且活动尚未开始时可以取消 |
| `waitlisted` | 已通过审核，等待名额。空位按申请时间分配 |
| `rejected` | 审核未通过。在报名仍开放时可重新提交 |
| `cancelled` | 已取消。在报名仍开放时可重新提交 |

截止时间与关闭报名均会停止接收新申请。活动开始前，既有申请仍可审核，确认报名取消或增加名额会触发递补。已签到的记录不能取消，也不能重复签到。基础版允许工作人员用样例活动提前演示签到，签到时间窗口留给组员细化。

## 首版选型与可优化项

- 采用原生 ES Modules，模块入口容易追踪，本地可通过 Node.js 直接启动。页面使用 hash 路由，构建后可放在静态托管的子目录下运行。
- 采用浏览器持久化 Mock API，适合四人用统一样例验证完整流程。以后若需要跨设备共享数据，可将 API 替换为服务端接口，同时引入真实登录和服务端权限校验。
- 组员可以从已有流程选择一项深化，例如候补变更记录、签到时间窗口、活动类型与筛选优化。验收时写清触发条件、异常提示和验证方法。
- 项目文档所需的 ACU、ADR 与个人反思请根据真正做过的协作填写。ACU 可记录任务、AI 建议、你的判断、代码改动与验证。ADR 可记录背景、备选方案、比较依据和选择理由。附上对应提交或测试结果。

## 公开项目与图片参考

以下公开项目用于参考业务设计。当前仓库的界面、代码与演示数据独立实现。

- Eventics 的校园活动场景和学生／发布者视角帮助确定活动发现与管理端的职责。[项目源码与 README](https://github.com/Avison-De-souza/event-management)
- Hi.Events 的活动名额和签到概览帮助确定确认人数、应到与已到指标。[项目源码与 README](https://github.com/HiEventsDev/Hi.Events)
- pretixSCAN 的按名单检入方式帮助确定签到名单由报名资格推导，以及重复签到反馈。[项目源码与 README](https://github.com/pretix/pretixscan-desktop) · [签到名单说明](https://docs.pretix.eu/guides/check-in/check-in-lists/)

### 前端排版与演示照片

首页参考 Cereal 的摄影专题排版，让照片占据主要版面，用宋体标题和细分隔线整理活动信息。[Paper Digital 的 Cereal 案例](https://www.paper-digital.com/cases/cereal)

照片为演示活动的场景配图，页面使用本地图片文件。替换活动配图时，在这里更新来源，并在 `src/features/discover.js` 内更新活动 ID 对应的文件。

| 位置 | 摄影者与来源 |
| --- | --- |
| 首页社团招新 | [葉又嘉，《百團大戰》](https://commons.wikimedia.org/wiki/File:%E7%99%BE%E5%9C%98%E5%A4%A7%E6%88%B0.jpg)，[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。网页用图已缩放，并随屏幕尺寸裁切。 |
| 版画工作坊 | [Sélina Farzaei](https://unsplash.com/photos/rubber-stamps-and-ink-on-mat-JYVLuyGyxlQ)，[Unsplash License](https://unsplash.com/license) |
| 草地电影放映夜 | [Son Tung Tran](https://www.pexels.com/photo/people-sitting-on-chairs-in-an-outdoor-cinema-6521575/) |
| 沿湖晨跑计划 | [aryapandusedjati](https://www.pexels.com/photo/group-of-runners-enjoying-a-morning-jog-outdoors-34712226/) |
| 旧书交换小站 | [Nafi's Eye](https://www.pexels.com/photo/people-browsing-books-at-an-outdoor-marketplace-36720201/) |
| 午后不插电音乐会 | [Emily MacDonald](https://www.pexels.com/photo/a-person-playing-the-acoustic-guitar-in-a-performance-with-a-band-10423281/) |
| 把春天种进花盆 | [Anna Shvets](https://www.pexels.com/photo/person-repotting-house-plants-5830878/) |
