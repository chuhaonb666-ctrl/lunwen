# 接口契约驱动的 AI 辅助测试与可视化编排平台

本科毕业设计项目。目标是构建一个面向接口测试的 Web 平台：导入 OpenAPI 契约，管理接口与测试用例，辅助生成和审核用例，通过可视化流程编排测试场景，执行请求并查看报告。

## 当前状态

当前仓库包含可运行的前端演示版。接口导入、用例生成、流程执行和报告展示均可操作，但数据、AI 建议和执行结果目前来自浏览器本地 Mock，尚未接入真实后端、数据库或大模型服务。

详细进度以 [docs/STATUS.md](docs/STATUS.md) 为准。

## 目标技术栈

- 前端：React、Vite、React Flow
- 后端：FastAPI、Pydantic、SQLAlchemy、httpx
- 数据库：SQLite
- 测试：Playwright 前端冒烟测试，后端使用 pytest

## 运行前端

```powershell
cd frontend
npm install
npm run dev
```

浏览器访问终端输出的本地地址。默认配置下通常为 `http://localhost:5173`。

构建：

```powershell
npm run build
```

## 项目文档

- [产品需求](docs/PRD.md)
- [系统架构](docs/ARCHITECTURE.md)
- [当前进度](docs/STATUS.md)
- [关键决策](docs/DECISIONS.md)
- [协作约定](AGENTS.md)

## 合规边界

本项目只对用户明确提供或从公开示例导入的接口发送请求。禁止用于未授权扫描、压测、攻击或获取他人数据。演示版不会向第三方 AI 服务发送数据。
