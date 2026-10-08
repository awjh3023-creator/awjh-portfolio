# 当前接续说明

## 当前入口与正式基线

后续开发从本仓库开始，网站源文件统一在 `site/`。这是已上线个人作品集的开发仓库，不是新建一套网站。

| 项目 | 接续事实 |
| --- | --- |
| GitHub | `awjh3023-creator/awjh-portfolio`，Private，默认分支 `main` |
| 正式网站 | <https://awjh.design/> |
| 导入版本 / 正式基线标签 | `hero-type-grid-20261008` |
| 生产托管 | 腾讯云 EdgeOne Pages |
| EdgeOne 项目 ID | `makers-arny30xxvlto` |
| 本次导入对应部署 ID | `dps7znsy7xkz` |
| 网站初始文件 | `site/` 下 204 文件，保持正式包原字节 |
| 基线信息与清单 | `baseline/release.json`、`baseline/hero-type-grid-20261008.sha256.json` |
| Git 推送是否部署 | 否；不启用 GitHub Pages 或 CI 自动发布 |

旧桌面目录是**历史维护与实验保留**，混合维护代码、曾镜像的部分最新修改与未上线实验，并不是整目录都是旧版。迁移比对时，相对正式包有 **7 个同路径文件字节不同、23 个文件缺失**，因此它不再作为新 Git 源，`site/` 从完整正式快照导入。旧 `outputs/` 内的正式 `candidate-release` 是**只读发布快照**。新仓库 checkout 是 Mac 与 Windows **唯一建议的后续开发入口**；各电脑克隆同一个远程仓库，通过提交与拉取同步。

更早历史见 [历史接续快照](历史接续-20261008.md)。本说明优先于该快照的旧开发路径和启动流程；历史记录本身不授权新的修改或发布。仓库迁移的实际验收应以本次独立验收记录为准，不推断 Windows 真机或 Codex 云端已经验证。

## 先做什么

阅读根目录 `AGENTS.md`，检查 Git 状态。工作区干净后在 `main` 拉取，再建 `codex/<任务名>` 分支。初次克隆可运行 `tools/verify-baseline.py`，核对初始正式版本；以后有意修改 `site/`，清单差异是预期结果，旧清单保持不变。

从仓库根目录预览：

```bash
python3 tools/preview.py --port 4183
```

Windows 使用 `py -3 tools/preview.py --port 4183`。打开 <http://127.0.0.1:4183/>。此预览支持媒体分片，问答返回 503，不调用真实模型；它不能证明真实 Dify、RAG、响应速度或生产函数正常。

## 代码地图

下表路径均相对仓库根目录。

| 功能 | 主要文件 |
| --- | --- |
| 首屏与响应式排版 | `site/index.html`、`site/styles.css`、`site/hero.js`、`site/hero-original.mp4`、`site/hero-poster.png` |
| 作品集问答 | `site/copilot.js`、`site/copilot-direct.css`、`site/copilot-showcase-data.js`、`site/copilot-handoff.js` |
| 招商银行 CRM 与原作阅读器 | `site/crm-case.js`、`site/crm-workspace.css`、`site/assets/crm/`、`site/assets/crm-videos/` |
| 小招猫 AIGC / LoRA | `site/xiaozhaomao.js`、`site/xiaozhaomao.css`、`site/assets/xiaozhaomao/` |
| 财资云大屏 | `site/treasury-dashboard.js`、`site/treasury-dashboard.css` |
| C4D / TRIAD 展厅 | `site/triad-exhibition.js`、`site/triad-exhibition.css`、`site/assets/triad-exhibition/` |
| 五项项目导航 | `site/project-index.js`、`site/project-index.css` |
| 共享屏幕转场 | `site/screen-handoff.js`、`site/screen-handoff.css` |
| 联系 / 专业能力面板 | `site/contact-panel.js`、`site/contact-panel.css` |
| 生产 Dify 代理 | `site/cloud-functions/api/dify-chat.js` |
| 生产媒体路由与分片 | `site/edge-functions/media/[[path]].js`、`site/media-parts/`、`site/edgeone.json` |

## 需要保留的行为

- 首屏保持三行英文标题与左侧对齐、五项项目索引；已移除的“查看精选项目”入口不恢复。
- 首屏视频、CRM 四段视频与完整原作、C4D 展厅素材必须保留。媒体分片和对应路由是一套完整资源。
- 项目主题色与相邻章节的正反向转场保留；短暂编号不能压住下一屏正文。
- 问答保留等待、停止、超时、失败、重试、草稿与会话边界；输入总请求仍有 500 字符限制。
- CRM 原作阅读器保留缩放、拖拽、长图阅读、加载失败重试，以及抽屉返回位置和焦点。
- 小招猫进入可视区后每 2000ms 切换页签；用户操作后停止，后台、离屏或弹层时暂停，减少动态时不自动轮播。
- 联系面板每次打开都有内部文字入场，支持 Escape、焦点循环、关闭回焦和复制反馈；七类 85 项能力原文不能擅加熟练度或成果。

## 现有未完成事项

这些是已记录的现状，不是本次全部待办；只有用户选择的项目才进入修改范围。

| 事项 | 当前限制 |
| --- | --- |
| 首屏湖北 / WORK / ABOUT | 原基线的 `#case-hubei-job-matching`、`#featured-work`、`#about` 没有实际目标；湖北完整案例资料待补充 |
| 真流式问答 | 当前是完整响应后显示，尚未贯通 SSE |
| 项目知识库过滤 | 请求文字限定范围，尚无知识库硬过滤 |
| 长 JD 与引用 | 500 字符总请求限制仍在；结构化检索引用未实现 |
| 模型与速度 | 历史样本不能证明当前模型或当前耗时；须在有授权时核对发布应用与真实日志 |
| RAG 质量 | 不能由几轮成功回复或健康接口推断完整质量 |
| 实体设备与辅助技术 | 未完成全面 Windows 真机、实体手机、读屏和系统减少动态验收 |

保持轻、精致、克制的视觉与真实内容。完成修改后检查受影响的页面、媒体、交互和错误状态；语法或基线校验通过不能替代浏览器验收。合并只更新代码，正式部署另见 [DEPLOYMENT](DEPLOYMENT.md)。
