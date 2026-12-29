# 新书制作与项目统筹手册（Maintainer Playbook）

这份手册写给项目维护者自己：把「选书 → 制作 → 验收 → 上架 → 发版 → 公开分享」固化成一套轻量、可复用的标准清单，避免书架越做越大时手忙脚乱。

---

## 一、选书与排期原则

1. **轻重搭配，防止燃尽**
   - **重型课本**（如《Deeplearning 深度学习笔记》，多章 + 实验室 + 自动判题）：制作周期长，适合拆章连载或阶段性发布；
   - **轻量单页**（如《提问的智慧 · 核心技法篇》，10~20 步滚动图解）：1~2 天可跑通上线，用来穿插在长书之间保持仓库活跃度与正反馈。
2. **选书前 2 分钟版权自查**
   - ✅ 开源教材 / 公有领域 / CC 协议 / 经典开源社区文章（可直接注明来源改编）；
   - ✅ 公开课 / 技术书的**个人学习笔记 + 原创可视化实验重构**（不照搬原书原文与插图）；
   - ❌ 禁止将受版权保护的原书 PDF、拆页文本提交到 Git 仓库。
3. **善用 Issue 收集灵感**
   - 给收到的 Book Request 打上标签，按读者点赞数 + 自己当前正好在学的主题决定下一本，把“我要学”和“大家想看”合一。

---

## 二、标准新书上架清单（Checklist）

每做一本新书（假设目录名为 `<slug>`，例如 `linear-algebra`），按顺序打勾即可：

### 1. 目录与制作规范
- [ ] 在 `books/<slug>/` 维护风格配置（`style.json`）、章节清单与事实核验表（`facts*.md`），原始 PDF 与 `pages/` 保持被 `.gitignore` 忽略；
- [ ] 在 `site/<slug>/` 输出纯静态网页书，入口为 `site/<slug>/index.html`；
- [ ] 所有内部资源与跳转均使用**相对路径**（不要写死 `/deep-learning/` 这类根路径），确保既能本地打开，也能在 GitHub Pages 子路径 `/unboring-books/<slug>/` 下正常加载；
- [ ] 若引入新的第三方离线库或字体，附带对应 License 文件并在 `README.md` 致谢区补充声明；
- [ ] **读者界面说人话**：书名、副标题、徽章与简介直接写书本身和读者能体验到的内容，**不把内部风格描述或工程参数搬上页面**（例如避免在书架/封面出现「XX实验版」「重度交互课本」「极客终端风」「试读标杆」「全程静音」「纯静态零后端离线可用」「MathJax SVG 引擎」等机器感措辞；这类技术说明仅留在 `README.md` 或开发文档中）。

### 2. 本地验收（上线前必查）
运行本地静态服务：
```bash
python -m http.server 8765 -d site
```
逐项检查：
- [ ] 桌面端访问 `http://localhost:8765/<slug>/`：页面加载流畅，浏览器 DevTools Console 无红色报错、Network 无 404；
- [ ] 切换到手机视口（如 390px 宽）：无横向滚动条、公式/Canvas 不溢出、按钮可正常点击；
- [ ] 断网/离线状态测试：不依赖外部 CDN，公式、字体与交互全部正常；
- [ ] 跑一遍 `git status`，确认没有意外把 `*.pdf`、`books/*/pages/` 或超大临时文件加入暂存区。

### 3. 上架必同步的 3 个文件
在抽离自动化数据脚本前，每次新增书籍需同步更新以下 3 处：
- [ ] `site/index.html`：新增书架卡片、直达按钮，并更新顶部 `stats-row` 的统计数字（作品数 / 实验室数 / 习题数）；
- [ ] `README.md`：更新顶部直达链接、书架内容表格、目录结构示例、路线图状态；
- [ ] `.github/ISSUE_TEMPLATE/errata-bug.yml`：在 `book-scope` 下拉列表中加入新书名称。

---

## 三、Git 与 GitHub 日常工作流（新手速查）

### 场景 A：日常小改动（修错别字、改 README、小修样式）
直接在 `main` 上提交即可，保持轻量：
```bash
git status
git add <改动的文件>
git commit -m "docs: 优化 README 路线图说明"
git push
```

### 场景 B：制作新书或较大改版（推荐开分支，防把线上搞挂）
```bash
# 1. 从 main 新建特性分支
git checkout main
git pull
git checkout -b feat/book-<slug>

# 2. 分阶段提交（每完成一章或一个里程碑就 commit 一次，不怕改坏）
git add books/<slug> site/<slug>
git commit -m "feat(<slug>): 完成前 2 章交互页面与实验"

# 3. 全部验收通过并同步完书架后，合并回 main
git checkout main
git merge feat/book-<slug>
git push

# 4. 清理已合并的本地分支
git branch -d feat/book-<slug>
```
推送到 `main` 后，`.github/workflows/pages.yml` 会自动重新部署 GitHub Pages，约 30 秒生效。

### 推荐的 Commit 前缀（简洁易懂即可）
- `feat:` 新增书籍、章节或交互功能
- `fix:` 修复公式/文字勘误、交互 Bug 或排版问题
- `docs:` 更新 README、路线图、手册或注释
- `chore:` 仓库配置、Workflow、Issue 模板等杂项维护

---

## 四、版本发布（Tag & Release）模板

每当完成一个重要里程碑（例如**首次建好开源基建 `v0.1.0`**，或**每上线一部新书 `v0.2.0`、`v0.3.0`**），建议顺手打一个 Git Tag 并在 GitHub 创建 Release：

```bash
git tag -a v0.1.0 -m "v0.1.0: 初始书架与开源基建上线"
git push origin v0.1.0
```

随后在 GitHub 仓库右侧 **Releases → Draft a new release** 选择对应 Tag，可直接套用下面模板：

```markdown
## ✨ 本次更新亮点
- 新增书目：《XXX》（简述交互特色、实验数量与在线直达链接）
- 体验优化 / 勘误修复：...

## 📖 在线体验
- 书架总入口：https://iilloong.github.io/unboring-books/
- 本次新书直达：https://iilloong.github.io/unboring-books/<slug>/

## 💡 制作小结（Learning in Public）
用 2~3 句话记录做这本书时踩过的坑、最有成就感的一个交互设计，以及下一本打算做什么。
```

---

## 五、公开学习（Learning in Public）传播闭环

每发完一个 Release，顺手花 10 分钟完成一次对外展示，收益远大于默默写代码：
1. 录一段 **10~15 秒**的交互动图（GIF / MP4）或截 2 张高清图，同步更新到 `README.md`；
2. 分享到你常活跃的社区（如 V2EX、掘金、即刻、小红书、X 等），结构固定为：**痛点（原书多枯燥）→ 动图展示（变成了什么样）→ 免费开源在线体验链接 + 欢迎去 Issue 许愿下一本**；
3. 把社区里收到的好建议顺手转成仓库 Issue，纳入下一轮书单排期。
