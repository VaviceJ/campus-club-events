# 校集项目现状与四人分工

## 项目目前做到哪一步

我们做的是「校园社团活动报名与签到平台」，按 Web 期末大作业题目Ⅰ（完整型）推进。仓库的 `main` 已有可运行的基础版。按 [README](../README.md) 启动后，从首页右上角切换学生、组织者和签到工作人员，能体验两条流程。

1. **活动发布 → 学生报名 → 组织者审核 → 学生查看结果。**
2. **已报名学生取消 → 候补按顺序补位 → 签到名单更新 → 工作人员签到。**

活动列表、搜索、报名状态、审核、名额管理、自动递补和签到都已有实现。项目用原生 HTML、CSS 和 JavaScript，使用本地 Mock API 和演示数据。每台设备有独立的演示数据，可以刷新或切换角色继续操作。正式提交还要完成各模块改进、四人联调、在线部署、团队项目文档、个人报告和答辩准备。

## 四个可认领模块

四个方向都按同一口径估算。**每人负责一块业务，完成表里的两项改进，承担一项跨模块工程任务，补本人测试，并审一个队友的 PR。** 每个方向都要有可操作的功能、可复现的测试和本人可以讲清楚的代码。下表是分工草案，等大家选定后确认负责人和具体范围。

| 选项 | 模块与本轮两项改进 | 跨模块工程任务 | 互审对象 |
| --- | --- | --- | --- |
| **A** | **活动发布与管理**。① 管理页按草稿、已发布、已关闭筛选。② 完善创建和改期表单的字段提示，明确时间、名额错误。 | 整理管理页共用的表单校验与错误提示样式。 | 审 B 的活动展示和报名入口。 |
| **B** | **活动发现与学生报名**。① 活动列表增加按时间和报名状态筛选。② 「我的报名」按状态筛选，并提示待审、候补和取消后可做的操作。 | 整理学生端和后台列表共用的空状态与失败提示。 | 审 C 的审核和候补结果。 |
| **C** | **报名审核与候补递补**。① 审核名单按报名状态筛选。② 记录一次递补的触发原因、补位同学和时间，并在审核页展示。 | 维护学生端、审核页、签到页共用的报名状态字段和显示规则。 | 审 D 的签到名单是否跟随补位更新。 |
| **D** | **现场签到与出勤**。① 签到名单支持按已签到、未签到筛选。② 添加当前活动的出勤记录导出。 | 汇总四人提供的浏览器操作步骤，维护两条跨模块流程的回归脚本。 | 审 A 的发布和校验流程。 |

### 各模块做到什么可以验收

| 选项 | 组内演示与测试 | 代码入口 |
| --- | --- | --- |
| **A** | 创建草稿并成功发布，能筛选到对应活动。提交无效时间或低于已确认人数的名额时，给出具体提示。 | `src/features/manage.js` 的活动管理和编辑页、`src/domain.js` 的活动规则。 |
| **B** | 筛选一场活动并完成报名。能在「我的报名」找到待审、候补等记录。筛选无结果时显示对应提示。 | `src/features/discover.js`、`src/features/registrations.js`。 |
| **C** | 满员时审核通过进入候补。有人取消，只给符合条件且顺位靠前的候补补位，并显示对应记录。 | `src/features/manage.js` 的审核页、`src/domain.js` 的审核与递补规则。 |
| **D** | 递补成功后出现在签到名单，取消报名者从名单移除。签到后可筛选并导出记录，重复签到会被拒绝。 | `src/features/attendance.js`、`src/domain.js` 的签到规则。 |

每人保留本人模块的分支、提交、PR 和测试结果。合并前验证至少一个正常场景和一个异常或边界场景，交接时附本人实现说明和可用于个人报告的协作记录。首次联调后一起比较实际工作量，范围偏大的模块先收窄，单项任务超出预期时再一起调整。

### 怎么选

在群里回复 **GitHub 用户名 + 首选模块 + 备选模块**，例如 `用户名 / B / D`。重复选择在组内商量，确认后把 A–D 对应的四名负责人写到这里。在线部署、团队文档汇总和答辩串讲由四人一起安排，每人准备自己负责模块的材料和演示。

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

## 技术选型与过程材料

- 采用原生 ES Modules，模块入口容易追踪，本地可通过 Node.js 直接启动。页面使用 hash 路由，构建后可放在静态托管的子目录下运行。
- 采用浏览器持久化 Mock API，适合四人用统一样例验证完整流程。以后若需要跨设备共享数据，可将 API 替换为服务端接口，同时引入真实登录和服务端权限校验。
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
| 首页校园活动航拍 | 用户提供的照片，经内置图像编辑工具调整为以中央校舍和草坪摊位为主的横幅。 |
| 新活动默认配图 | [Keira Burton](https://www.pexels.com/photo/multiethnic-students-studying-together-in-park-6146960/) |
| 版画工作坊 | [Sélina Farzaei](https://unsplash.com/photos/rubber-stamps-and-ink-on-mat-JYVLuyGyxlQ)，[Unsplash License](https://unsplash.com/license) |
| 草地电影放映夜 | [Son Tung Tran](https://www.pexels.com/photo/people-sitting-on-chairs-in-an-outdoor-cinema-6521575/) |
| 沿湖晨跑计划 | [aryapandusedjati](https://www.pexels.com/photo/group-of-runners-enjoying-a-morning-jog-outdoors-34712226/) |
| 旧书交换小站 | [Nafi's Eye](https://www.pexels.com/photo/people-browsing-books-at-an-outdoor-marketplace-36720201/) |
| 午后不插电音乐会 | [Emily MacDonald](https://www.pexels.com/photo/a-person-playing-the-acoustic-guitar-in-a-performance-with-a-band-10423281/) |
| 把春天种进花盆 | [Anna Shvets](https://www.pexels.com/photo/person-repotting-house-plants-5830878/) |
