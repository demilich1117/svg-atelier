# SVG Atelier

SVG Atelier（SVG 工坊）是一款 local-first 的 SVG 装饰创作工具。它可以独立使用，也可以连接任意 Web 或角色卡项目，把素材发布到指定目录。

## 当前可用

- 本地素材库、命名和标签
- 安全 SVG 导入、源码编辑与实时预览
- 配色、线宽、缩放、旋转和透明度微调
- 透明、浅色、深色背景检查
- SVG / 工程 JSON 导入导出
- OpenAI、OpenAI-compatible、Claude、Gemini、DeepSeek 配置与生成接口
- CLI 校验和本地工作台

## 安装与启动

需要 Node.js 22.14 或更高版本。

```bash
npm install --global svg-atelier
svg-atelier studio
```

从源码运行：

```bash
git clone https://github.com/demilich1117/svg-atelier.git
cd svg-atelier
npm install
npm start
```

浏览器会打开仅监听 `127.0.0.1` 的本地工作台。也可以指定素材数据目录：

```bash
svg-atelier studio --data-dir D:\\SVG-Library
```

## 模型密钥

密钥只由本地 Node 进程读取，不会写入素材文件：

```powershell
$env:OPENAI_API_KEY='...'
$env:ANTHROPIC_API_KEY='...'
$env:GEMINI_API_KEY='...'
$env:DEEPSEEK_API_KEY='...'
```

OpenAI-compatible 服务使用 `OPENAI_COMPATIBLE_API_KEY`。模型名和 Base URL 可以直接在界面中修改。DeepSeek 当前连接器标记为实验性视觉：官方 API 若拒绝图片输入，工坊会原样显示错误，不会自动切换到其他付费模型。

## 素材格式与安全

每个素材由 SVG 与 `.svg-atelier.json` 工程文件组成。SVG 会在导入、源码应用、AI 返回和落盘前经过白名单校验；脚本、事件属性、外链资源、`foreignObject` 与嵌入图片都会被拒绝。预览仍运行在隔离的 iframe 中。

默认素材库位于用户目录的 `SVG Atelier Library`，可用 `--data-dir` 改到任意项目或同步目录。

## CLI

```bash
svg-atelier validate decoration.svg
svg-atelier studio
```

## 开发

```bash
npm test
npm run check
npm run pack:check
```

MIT
