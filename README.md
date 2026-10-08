# 魏佳豪个人作品集 · awjh-portfolio

这是 [awjh.design](https://awjh.design/) 的开发仓库，GitHub 地址为 [awjh3023-creator/awjh-portfolio](https://github.com/awjh3023-creator/awjh-portfolio)，可见性为 **Private**。

`site/` 从最新正式线上版本 `hero-type-grid-20261008` 的完整发布包导入，初始 **204 个文件保持原字节**。正式部署为腾讯云 EdgeOne Pages，部署 ID `dps7znsy7xkz`。GitHub 保存代码、协作和版本历史；**提交或 push 不会自动更新网站**，本仓库不启用 GitHub Pages 或自动发布流水线。

![正式版首页截图](docs/images/homepage.jpg)

## 从哪里继续开发

它们属于同一个网站，不是三个独立项目：

| 位置 | 用途 |
| --- | --- |
| 本仓库的 `site/` | 后续 Mac 与 Windows 唯一建议的开发入口 |
| 旧桌面维护目录 | 历史维护与实验保留，部分内容没有上线，不再作为新的 Git 源 |
| 旧 `outputs/` 中的 `candidate-release` | 正式发布时的只读快照，保留作追溯，不能继续直接修改 |

桌面目录混合了维护代码、已镜像的部分最新修改与未上线实验，并不是整目录都是旧版。迁移比对时，相对完整正式包有 7 个同路径文件字节不同、23 个文件缺失，因此 Git 的 `site/` 从完整正式快照导入。

历史目录的详细说明在 [历史接续快照](docs/历史接续-20261008.md)。以后从本仓库的当前代码、Git 状态和 [HANDOFF](docs/HANDOFF.md) 开始；历史快照中的绝对路径、启动脚本和旧授权仅供参考。

## 本地预览

这是原生 HTML、CSS、JavaScript 网站，无需 npm 安装或构建。安装 Python **3.10 或以上**，在仓库根目录执行：

Mac：

```bash
python3 tools/preview.py --port 4183
```

Windows：

```powershell
py -3 tools/preview.py --port 4183
```

打开 [本地预览](http://127.0.0.1:4183/)，停止时按 `Ctrl+C`。预览工具支持正式版的分片媒体与浏览器 Range 请求；请通过此入口检查视频，不要双击 `index.html` 验收。

本地 `/api/dify-chat` 返回 **503**，用于呈现服务不可用状态，不连接真实 Dify 或模型。真实问答及生产边缘函数需要 EdgeOne 服务端环境。[配置示例](config/dify.env.example) 只列名称和空值，预览工具不会加载它。

## 文件结构

```text
site/       网站完整源文件、原媒体、生产函数与 EdgeOne 配置
tools/      跨平台预览、初始基线校验、提交前凭据扫描
baseline/   首次导入的正式版本信息及 204 文件 SHA-256 清单
config/     仅含空值的配置名称示例
docs/       当前协作说明、截图与历史接续快照
```

初次克隆后可校验正式包：

```bash
python3 tools/verify-baseline.py
```

Windows 将 `python3` 换成 `py -3`。该检查针对初始正式基线；后续有意修改 `site/` 后出现差异是预期结果，不能为让它通过而重写旧清单。

提交前暂存本次文件并扫描：

```bash
git diff --staged
python3 tools/check-secrets.py --staged
```

扫描通过不等于完整安全审计，仍需人工检查差异。不要提交实际 `.env`、密钥、token、登录资料或平台配置值。

## 协作与发布

两台电脑采用“拉取 → `codex/` 分支 → 修改 → 预览与检查 → 提交 → push → Pull Request → 审阅合并”的流程。它不是实时文件共享；换电脑前提交并 push，另一台先拉取再继续。

- [Mac / Windows 安装、登录与协作步骤](docs/MAC_WINDOWS.md)
- [当前代码地图与接续事项](docs/HANDOFF.md)
- [Codex 本地与云端接入](docs/CODEX.md)
- [EdgeOne 发布与回退边界](docs/DEPLOYMENT.md)
- [仓库工作规则](AGENTS.md)

正式发布需要本次用户明确授权。当前版本参数 [`?v=hero-type-grid-20261008`](https://awjh.design/?v=hero-type-grid-20261008) 是检查入口，不是历史版本选择器。基线标签保持固定；以后的正式版本另建标签，回退通过新提交保留历史。
