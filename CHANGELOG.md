# Changelog

## 0.3.0

- 新增前端 API Key 密码输入，并按提供方隔离保存在当前标签页会话中。
- 新增模型自动发现与手动重试，支持 OpenAI、OpenAI-compatible、Claude、Gemini 和 DeepSeek。
- 保留环境变量回退与自定义模型名输入，不会把密钥写入素材或本地数据目录。

## 0.2.0

- 新增场景试摆工作区，可载入本地 HTML 或 localhost 开发页面。
- 新增 1200 / 390 / 320 响应式画框与各断点独立的位置、尺寸、旋转、层级和透明度参数。
- 支持拖拽、缩放、键盘微调与多贴纸图层管理。
- 支持生成 `<img>`、CSS background、inline SVG 接入代码并导出试摆方案。

## 0.1.0

- 首个可发布 MVP：本地素材库、版本快照、实时 SVG 预览与安全导入。
- 支持配色、缩放、旋转、透明度、标签与源码微调。
- 提供 OpenAI、OpenAI-compatible、Claude、Gemini 和实验性 DeepSeek 连接器。
- 提供 SVG / SVG Atelier 工程导入导出与 CLI 校验。
