# Contributing

欢迎提交缺陷、模型连接器与编辑能力改进。

1. 从 `main` 创建分支。
2. 运行 `npm test`、`npm run check` 与 `npm run pack:check`。
3. 不要提交 API Key、生成素材库或 Playwright 输出。
4. 新增提供方时，请把协议转换保持在 `src/providers`，并用模拟请求覆盖测试。

所有 SVG 输入都必须经过现有白名单校验，不要在预览端放宽 CSP 或 iframe 隔离。
