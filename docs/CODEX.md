# 用 Codex 接续本仓库

## 本地 Codex

在 Codex 桌面 App 打开这份仓库所在文件夹，选择本地 Codex 工作方式。Mac 后续以新仓库为主开发目录；Windows 先按 [MAC_WINDOWS](MAC_WINDOWS.md) 克隆同一 Private 仓库，再打开自己的克隆。

新聊天的第一步是读取根目录 `AGENTS.md`、`docs/HANDOFF.md` 并检查 `git status`、当前分支与远程；工作区干净时先更新 `main`，再建立 `codex/<任务名>` 分支。既有未提交修改先保留，不覆盖。

可以用下面这段任务开场：

```text
请先读 AGENTS.md 和 docs/HANDOFF.md，并检查 Git 状态。
这是 awjh.design 的正式版开发仓库，源文件在 site/。
先拉取远程更新，再在 codex/任务分支处理我的需求。
保留原媒体与真实内容，完成浏览器验收、差异审阅和提交前凭据扫描。
完成后提交、push 并创建 PR 供我审阅；正式部署需要我另外明确授权。
本次需求：填写具体需求。
```

本地 Codex 读取已经打开的工作目录，可以在本机已获授权的 Git / GitHub 登录环境中同步。本地使用不要求云环境已建立。完成任务应说明实际改动、验证和限制，更新必要接续记录，再按当前授权 push 分支、创建 PR。

本地预览用 `python3 tools/preview.py --port 4183`，Windows 用 `py -3`。原生网站无需 npm 构建；生产函数需要 EdgeOne，本地问答为 503，不承诺真实 Dify 可用。

## GitHub 插件与云端权限

**上传 GitHub 不等于所有 ChatGPT、Codex 插件或云环境自动获得仓库访问权限。** 本仓库是 Private，需要对相应连接单独授权。

本次创建时，本机 GitHub CLI 可读新仓库；对话中的 GitHub 插件虽然显示同一账户，对新私仓查询返回 404，尚未确认访问权限。用户需在 GitHub 的 **Settings → Applications** 中找到对应 ChatGPT / Codex GitHub App 的安装或授权设置，将 `awjh-portfolio` 加入允许访问的仓库，再回到产品刷新连接并选择该仓库。界面名称以实际账户显示为准。

仅在授权后仍能读取仓库，才可把插件访问写成已确认。这个步骤由用户在账户设置中确认；不要把 token 复制到聊天或仓库。

要使用 Codex 云端，需要在对应产品选择已授权仓库并配置云环境，检查分支、任务范围、运行依赖和网络要求。云环境中 Python 至少 3.10；现有站点不需要 npm 安装。不要为接续 UI 配置真实 Dify 密钥、模型调用或自动部署。

目前没有承诺该私仓已被插件访问，也没有承诺云环境已创建或完成验收。云任务生成代码变更或 PR 后，仍需本地拉取、预览、审阅与合并；正式上线遵守 [DEPLOYMENT](DEPLOYMENT.md) 的独立授权流程。

操作入口参考 OpenAI 官方 [Codex App 文档](https://learn.chatgpt.com/docs/app) 与 [Codex Cloud 文档](https://learn.chatgpt.com/docs/cloud)。官方说明提供打开文件夹、选择 Codex、仓库选择与云环境设置的方法；实际可见入口和权限以当前账号为准。
