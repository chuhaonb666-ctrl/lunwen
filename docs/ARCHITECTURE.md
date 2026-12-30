# 系统架构

## 1. 架构原则

- 先完成真实闭环，再扩展智能化能力。
- 契约是结构化事实来源，AI 输出只是待审核建议。
- 执行顺序由图数据决定，画布坐标只负责展示。
- 历史报告保存快照，不直接引用可能继续变化的用例。
- 首版采用单体前后端分离架构，降低本科项目部署和调试成本。

## 2. 当前实现

当前只有前端演示层：

```text
Browser
  |
  +-- React UI
  +-- React Flow canvas
  +-- Local mock data
  +-- localStorage persistence
```

主要文件：

- `frontend/src/App.jsx`：页面、交互和 Mock 业务逻辑
- `frontend/src/mockData.js`：接口、用例、场景和报告示例数据
- `frontend/src/styles.css`：响应式视觉样式
- `frontend/scripts/smoke.mjs`：Playwright 冒烟测试

当前没有服务端 API、数据库、真实 HTTP 执行器或真实模型调用。

## 3. 目标架构

```text
Browser
  |
  v
React + Vite + React Flow
  |
  | REST / JSON
  v
FastAPI application
  +-- Project and contract service
  +-- Interface and case service
  +-- Suggestion service
  |     +-- Deterministic rule generator
  |     +-- Optional LLM adapter
  |     +-- Schema validator
  +-- Scenario service
  |     +-- DAG validator and topological sort
  +-- Execution service
  |     +-- httpx HTTP executor
  |     +-- Variable resolver
  |     +-- Assertion evaluator
  +-- Report service
  |
  v
SQLAlchemy + SQLite
```

建议目录：

```text
backend/
  app/
    api/
    core/
    models/
    schemas/
    services/
    main.py
  tests/
docs/
frontend/
```

## 4. 核心数据模型

- `Project`：测试项目及环境配置入口。
- `Contract`：一份 OpenAPI 文档版本及其解析状态。
- `ApiOperation`：从契约解析出的 HTTP 方法和路径。
- `TestCase`：请求模板、路径参数、头、断言、来源、审核状态和版本。
- `SuggestionBatch`：一次规则或 AI 生成批次及模型元数据。
- `Scenario`：场景元数据和当前版本。
- `ScenarioNode`：引用用例或控制节点，保存画布位置和执行配置。
- `ScenarioEdge`：依赖关系及可选变量映射。
- `Execution`：一次场景运行及其快照、状态和时间。
- `NodeExecution`：单节点请求、响应、断言、日志和耗时。

所有跨实体引用使用稳定 ID，不使用展示名称作为关联键。

## 5. 契约处理

1. 接收 JSON 或 YAML，限制文件大小和内容类型。
2. 使用 OpenAPI 校验器检查版本与结构。
3. 解析 paths、operations、parameters、requestBody、responses 和 `$ref`。
4. 为每个 operation 生成稳定标识并保存来源位置。
5. 把结构不合格或无法解析的元素记录为警告，不静默丢弃。
6. 在重新导入时比较差异，明确保留、更新或废弃的实体。

## 6. 用例生成流水线

```text
Contract operation
  -> normalized test model
  -> deterministic rules
  -> optional AI proposal
  -> JSON Schema validation
  -> deduplication and risk labels
  -> human review
  -> approved test case
```

规则生成应先覆盖可解释场景：必填字段缺失、类型错误、枚举非法、数值边界、字符串长度、格式错误和正常样例。AI 的价值是补充业务语义和组合场景，不应替代结构校验。

模型适配层必须隐藏供应商差异，保存模型名、提示词版本、输入摘要、校验结果和失败原因。没有密钥或网络时，平台仍能依靠规则生成器工作。

## 7. 场景编排与执行

1. 保存节点、边、变量映射和画布布局。
2. 执行前校验：节点存在、边引用合法、无自环、至少一个入口。
3. 使用 Kahn 算法生成拓扑顺序；发现环时返回可定位错误。
4. 运行过程中维护共享上下文，并限制变量作用域。
5. 对每个节点执行变量替换、请求发送、响应解析、断言和日志记录。
6. 根据失败策略决定依赖节点状态。
7. 完成后生成场景与节点级报告。

首版可使用单个异步执行器。任务队列、分布式 Worker 和并行分支属于后续扩展。

## 8. 安全设计

- 目标 URL 默认只允许用户显式配置的测试环境。
- 过滤本机、云元数据和其他高风险地址，除非用户明确修改运行策略。
- 请求头中的 Authorization、Cookie 和 API Key 在日志中脱敏。
- 上传文档和响应体设置大小限制。
- 私钥、模型密钥和环境变量只从本地环境读取。
- 平台定位为授权接口测试，不提供漏洞利用或压测能力。

## 9. 测试策略

- 单元测试：OpenAPI 归一化、规则生成、Schema 校验、变量替换、断言、拓扑排序。
- 集成测试：数据库事务、API 契约、执行器 Mock、失败与超时处理。
- 前端冒烟测试：关键页面、导入、生成、编排、报告和移动端溢出。
- 验收测试：使用可控示例服务完成整条 MVP 闭环。
