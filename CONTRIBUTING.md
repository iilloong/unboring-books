# 参与贡献 / Contributing to unboring-books

感谢你关注 **unboring-books**！这是一个由作者主导持续更新的 **Learning in Public** 交互式网页书架项目。无论你是想推荐一本好书、指出一个公式笔误，还是想提交一处样式修复，都非常欢迎！

## 你可以这样参与

### 1. 📚 推荐或投票“下一本书”
觉得某本硬核好书纯看文字太容易犯困？欢迎直接通过 [许愿下一本书（Book Request）](https://github.com/iilloong/unboring-books/issues/new?template=book-request.yml) 提交建议，或者给已有的书单 Issue 点个 👍——点赞越高的主题越容易优先排期。

### 2. 🐛 反馈勘误与体验问题
如果你在阅读时发现：
- 数学公式、推导或文字存在笔误；
- 交互实验、滑块、Canvas 动画异常；
- 手机端排版错位或页面链接失效；

欢迎通过 [勘误与体验反馈（Errata / Bug Report）](https://github.com/iilloong/unboring-books/issues/new?template=errata-bug.yml) 告诉我，附上具体章节或截图会非常帮大忙。

### 3. 🔧 提交小型修复 PR（勘误 / 样式 / 交互优化）
如果你愿意直接动手修复文字笔误、公式排版或交互小 Bug，可以按以下极简步骤提交 Pull Request：

1. Fork 本仓库并克隆到本地；
2. 从 `main` 拉出一个新分支（例如 `fix/c2w2-typo`）；
3. 修改文件后，在仓库根目录启动本地静态服务器验证效果：
   ```bash
   python -m http.server 8765 -d site
   ```
   打开 http://localhost:8765/ 检查桌面端与移动端视口，确认无控制台报错；
4. 提交清晰的 Commit 信息并推送到你的 Fork，发起 Pull Request。

> 如果计划做较大的功能重构或打算按 [Papermorph](https://github.com/DozenTwelve/Papermorph) 规范贡献整本新书，建议先开一个 Issue 简单对齐方向，避免重复劳动。

## 版权与内容红线

为了保护原作者权益并让项目健康长久地运行，请共同遵守以下底线：

- **禁止提交原始受版权保护材料**：不要上传原书 PDF、扫描件、拆页文本或大段照搬的受版权保护正文（`.gitignore` 已默认忽略 `*.pdf` 与 `books/*/pages/`）；
- **优先开源与原创重构**：优先选取开源协议 / 公有领域 / 公开课程材料，或基于个人学习理解进行**原创讲解 + 交互实验可视化重构**；
- **尊重第三方开源许可**：如引入离线字体、脚本或第三方库（例如本仓库已使用的 Apache-2.0 协议 MathJax 与 OFL 字体），需保留对应的许可证文件并在 `README.md` 注明出处；
- **保持纯静态与离线友好**：本仓库书架定位为纯静态、零后端、默认静音的离线可访问网页，请避免引入需要后端服务或必须联网的脆弱外链依赖。

## 版权说明

本仓库自编网页代码与交互内容默认保留作者权利（仅供个人公开学习与交流，未经许可请勿用于商业用途）；所涉参考课程与原著的原有版权归原作者及各自机构所有，第三方开源组件许可声明见 [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md)。你提交并被合并的勘误或修复将一并纳入本仓库用于公开学习展示。
