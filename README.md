# SVG Atelier

SVG Atelier（SVG 工坊）是一款 local-first 的 SVG 装饰创作工具。它可以独立使用，也可以连接任意 Web 或角色卡项目，把素材发布到指定目录。

## 当前可用

- 本地素材库、命名和标签
- 安全 SVG 导入、源码编辑与实时预览
- 配色、线宽、缩放、旋转和透明度微调
- 透明、浅色、深色背景检查
- SVG / 工程 JSON 导入导出
- OpenAI、OpenAI-compatible、Claude、Gemini、DeepSeek 配置与生成接口
- 前端 API Key 会话输入与可用模型自动发现
- CLI 校验和本地工作台
- 场景试摆：把 SVG 临时摆进本地 HTML 或 localhost 开发页面
- 1200 / 390 / 320 三档响应式预览与独立位置参数
- 一键生成 `<img>`、CSS background 或 inline SVG 接入代码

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

## 场景试摆

点击顶栏的“场景试摆”，再选择一种目标页面：

1. 上传一份本地 `.html` 文件；或输入正在开发的 `localhost` / `127.0.0.1` 地址。
2. 点击“放入当前 SVG”，在画框里直接拖动贴纸，拖右下角改变大小；也可以在右侧精确调整坐标、宽度、旋转、层级和透明度。
3. 分别切换 1200、390、320，给每个宽度保存独立摆放位置。
4. 在“接入代码”里选择 `<img>`、CSS background 或 inline SVG，填写素材路径后复制代码。
5. 需要留档时，导出 `.svg-atelier-scene.json` 试摆方案。

试摆不会修改目标 HTML，只在 SVG Atelier 的隔离画框中叠加预览。localhost 模式仅接受本机地址；目标页面若禁止 iframe 嵌入，浏览器可能无法展示它。

## 模型密钥

在“AI 雕刻台”的 **API Key** 输入框中粘贴密钥。密钥默认以密码形式显示，只保存在当前浏览器标签页的 `sessionStorage`；关闭标签页后清除，不会写入素材、试摆方案或服务器数据目录。

填写 Key 后离开输入框，工坊会自动请求可用模型；也可以点击“获取模型”重试。模型框仍允许手动输入，便于使用未出现在列表中的兼容模型。OpenAI-compatible 服务需要先填写自己的 API Base URL。

也可以继续使用环境变量，前端 Key 留空时会自动回退：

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
