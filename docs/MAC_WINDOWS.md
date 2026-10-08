# Mac 与 Windows 协作

两台电脑各有一份本仓库的克隆，通过 GitHub 同步已提交的版本。这不是实时文件共享。Mac 的新仓库目录作为之后主开发入口；旧桌面维护目录继续保留，不要与新仓库混用。

## Windows 首次安装与克隆

1. 安装 [Git for Windows](https://git-scm.com/install/windows)，保留 Git Credential Manager 登录支持。
2. 安装 [Python 3.10 或以上](https://www.python.org/downloads/windows/)。安装后重新打开终端，运行 `py -3 --version`，确认版本符合要求。
3. 使用已有 GitHub Desktop，或安装 [GitHub Desktop](https://desktop.github.com/) 后通过浏览器登录 `awjh3023-creator`。在 **File → Clone repository → GitHub.com** 找到私有仓库 `awjh-portfolio`，选择本地目录并克隆。列表未出现时先确认账户与仓库权限，也可在 URL 页填写仓库地址。

如果使用终端克隆，在希望保存项目的父目录执行：

```powershell
git clone https://github.com/awjh3023-creator/awjh-portfolio.git
cd awjh-portfolio
```

首次 HTTPS 访问由 Git Credential Manager 打开浏览器登录 GitHub。**不能把 GitHub 账户密码当作 Git 密码**；不要把 token 复制到本说明或提交到仓库。Private 仓库只对获得权限的账户可见。

## Mac 后续入口

Mac 使用已经建立的新本地仓库。若更换位置或电脑，在父目录执行同样的 HTTPS 克隆命令，并进入 `awjh-portfolio`。不要重新从旧桌面目录初始化第二个项目，也不要把本仓库放进会同时改写文件的实时同步目录。

## 配置提交身份

进入仓库，在 GitHub **Settings → Emails** 获取自己的 `noreply` 地址。将下面第二行的占位文字替换为该地址再执行；使用仓库级配置，不影响其他项目。

```bash
git config --local user.name "awjh3023-creator"
git config --local user.email "YOUR_GITHUB_NOREPLY_ADDRESS"
git config --local --get user.name
git config --local --get user.email
```

提交身份是署名信息，浏览器登录是仓库访问认证，两者分别配置。

## 每次开发

先检查状态，输出为空才按下面流程切回并更新 `main`：

```bash
git status --short
git switch main
git pull --ff-only
git switch -c codex/describe-your-change
```

把分支名换成当前任务的简短名称。若有未提交修改，先确认来源并保存本次工作，不能强行切换或清理它们。

编辑 `site/` 中对应文件，从仓库根目录启动预览：

| Mac | Windows |
| --- | --- |
| `python3 tools/preview.py --port 4183` | `py -3 tools/preview.py --port 4183` |

打开 <http://127.0.0.1:4183/>；停止服务按 `Ctrl+C`。它支持媒体分片，问答只返回 503，不连接真实模型。端口占用时先识别已有服务，或选用其他空闲端口，不结束不明进程。

预览并完成本次验收后审阅差异，明确暂存本次修改的文件：

```bash
git diff
git add site/path-to-changed-file
git diff --staged
```

上面的文件路径是示例，换成实际文件，不盲目暂存所有文件。提交前扫描暂存内容：

Mac：

```bash
python3 tools/check-secrets.py --staged
```

Windows：

```powershell
py -3 tools/check-secrets.py --staged
```

确认扫描和人工检查通过，再提交并推送：

```bash
git commit -m "Describe the change"
git push -u origin HEAD
```

在 GitHub 创建目标为 `main` 的 Pull Request，写明改动、实际测试与限制。用户审阅合并后，另一台电脑在干净工作区切到 `main` 并执行 `git pull --ff-only`。合并和 push 都不会自动部署正式站点。

## 换电脑前后

- 离开当前电脑前：保存文件、完成必要检查、提交并 push；草稿也可保存在自己的任务分支上，并写清进度。
- 到另一台电脑后：先运行 `git status --short`，输出为空才继续。执行 `git fetch origin`；继续同一任务时，如果本机还没有这个分支，执行 `git switch --track origin/codex/describe-your-change`，已有则执行 `git switch codex/describe-your-change`，然后在干净工作区 `git pull --ff-only`。把示例分支名换成实际任务名；新任务则从更新后的 `main` 新建分支。
- 不同时在两台电脑修改同一分支的同一文件。不同任务使用不同 `codex/` 分支，通过 PR 汇合。
- 初次克隆可运行 `verify-baseline.py`；后续修改网站后的差异是预期，不重新生成初始正式清单。

## 冲突处理

拉取不能快进或出现冲突时先停下。把已确认可保存的修改提交到自己的任务分支；未跟踪文件必要时复制到仓库外备份，凭据不进入提交。保留当前分支，然后：

```bash
git fetch origin
git merge origin/main
git status
```

逐文件理解并手工合并冲突，保留双方需要的行为。复查页面和差异，暂存解决后的文件、运行凭据扫描，再提交合并并 push。若冲突来自同一任务分支的远程更新，应先确认两台电脑的各自改动，再合并对应远程分支；不能直接覆盖。

不要用 force push、`reset --hard`、删除文件或移动正式标签解决冲突。无法判断两处改动用途时保留工作并让用户决定。代码回退使用 PR 中的 `git revert` 新提交。

本说明提供跨平台操作路径；不代表已在 Windows 真机完成本次验收。
