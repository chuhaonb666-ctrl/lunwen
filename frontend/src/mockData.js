export const sampleOpenApi = {
  openapi: "3.0.3",
  info: {
    title: "Generic Commerce API",
    version: "1.4.0",
  },
  servers: [{ url: "https://api.demo.local" }],
  paths: {
    "/auth/token": {
      post: {
        summary: "获取访问令牌",
        tags: ["认证"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["username", "password"],
                properties: {
                  username: { type: "string", example: "qa_engineer" },
                  password: { type: "string", example: "demo1234" },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: "登录成功",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    access_token: { type: "string" },
                    expires_in: { type: "integer", example: 3600 },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/users/{id}": {
      get: {
        summary: "查询用户详情",
        tags: ["用户"],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer", example: 1001 },
          },
        ],
        responses: {
          200: {
            description: "查询成功",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    id: { type: "integer" },
                    name: { type: "string" },
                    status: { type: "string", enum: ["active", "disabled"] },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/orders": {
      post: {
        summary: "创建订单",
        tags: ["订单"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["sku", "quantity"],
                properties: {
                  sku: { type: "string", example: "SKU-2026" },
                  quantity: { type: "integer", minimum: 1, maximum: 20 },
                  remark: { type: "string", maxLength: 120 },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: "创建成功",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    order_id: { type: "string" },
                    status: { type: "string" },
                    total_amount: { type: "number" },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/orders/{orderId}": {
      get: {
        summary: "查询订单详情",
        tags: ["订单"],
        parameters: [
          {
            name: "orderId",
            in: "path",
            required: true,
            schema: { type: "string", example: "ORD-78321" },
          },
        ],
        responses: {
          200: {
            description: "查询成功",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    order_id: { type: "string" },
                    status: { type: "string" },
                    total_amount: { type: "number" },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
};

export const initialInterfaces = [
  {
    id: "if-auth-token",
    method: "POST",
    path: "/auth/token",
    name: "获取访问令牌",
    folder: "认证",
    description: "校验用户名和密码，返回 Bearer Token。",
    baseUrl: "https://api.demo.local",
    parameters: [],
    body: {
      username: "qa_engineer",
      password: "demo1234",
    },
    response: {
      access_token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.demo",
      expires_in: 3600,
    },
    statusCode: 200,
    coverage: 92,
  },
  {
    id: "if-user-detail",
    method: "GET",
    path: "/users/{id}",
    name: "查询用户详情",
    folder: "用户",
    description: "按用户 ID 查询基础资料和当前状态。",
    baseUrl: "https://api.demo.local",
    parameters: [{ name: "id", in: "path", required: true, value: "1001" }],
    body: null,
    response: {
      id: 1001,
      name: "演示用户",
      status: "active",
    },
    statusCode: 200,
    coverage: 76,
  },
  {
    id: "if-create-order",
    method: "POST",
    path: "/orders",
    name: "创建订单",
    folder: "订单",
    description: "创建待支付订单，数量限制为 1 到 20。",
    baseUrl: "https://api.demo.local",
    parameters: [],
    body: {
      sku: "SKU-2026",
      quantity: 2,
      remark: "接口测试演示订单",
    },
    response: {
      order_id: "ORD-78321",
      status: "pending",
      total_amount: 298.0,
    },
    statusCode: 201,
    coverage: 88,
  },
  {
    id: "if-order-detail",
    method: "GET",
    path: "/orders/{orderId}",
    name: "查询订单详情",
    folder: "订单",
    description: "通过订单编号查询订单状态和金额。",
    baseUrl: "https://api.demo.local",
    parameters: [
      {
        name: "orderId",
        in: "path",
        required: true,
        value: "{{order_id}}",
      },
    ],
    body: null,
    response: {
      order_id: "ORD-78321",
      status: "pending",
      total_amount: 298.0,
    },
    statusCode: 200,
    coverage: 64,
  },
];

export const initialCases = [
  {
    id: "case-001",
    interfaceId: "if-auth-token",
    name: "使用正确账号密码登录",
    type: "正常场景",
    source: "手工创建",
    priority: "P0",
    assertions: 4,
    status: "通过",
    duration: 128,
    lastRun: "12-28 19:46",
  },
  {
    id: "case-002",
    interfaceId: "if-auth-token",
    name: "密码错误时拒绝登录",
    type: "异常场景",
    source: "规则生成",
    priority: "P0",
    assertions: 3,
    status: "通过",
    duration: 112,
    lastRun: "12-28 19:46",
  },
  {
    id: "case-003",
    interfaceId: "if-auth-token",
    name: "用户名称为空",
    type: "必填校验",
    source: "AI 辅助",
    priority: "P1",
    assertions: 2,
    status: "通过",
    duration: 106,
    lastRun: "12-28 19:46",
  },
  {
    id: "case-004",
    interfaceId: "if-user-detail",
    name: "查询有效用户",
    type: "正常场景",
    source: "手工创建",
    priority: "P0",
    assertions: 5,
    status: "通过",
    duration: 145,
    lastRun: "12-28 19:46",
  },
  {
    id: "case-005",
    interfaceId: "if-user-detail",
    name: "用户 ID 使用非整数",
    type: "类型异常",
    source: "AI 辅助",
    priority: "P1",
    assertions: 2,
    status: "失败",
    duration: 161,
    lastRun: "12-28 19:46",
  },
  {
    id: "case-006",
    interfaceId: "if-create-order",
    name: "创建合法订单",
    type: "正常场景",
    source: "规则生成",
    priority: "P0",
    assertions: 6,
    status: "通过",
    duration: 208,
    lastRun: "12-28 19:46",
  },
  {
    id: "case-007",
    interfaceId: "if-create-order",
    name: "购买数量超过上限",
    type: "边界值",
    source: "AI 辅助",
    priority: "P1",
    assertions: 3,
    status: "待审核",
    duration: null,
    lastRun: "尚未执行",
  },
  {
    id: "case-008",
    interfaceId: "if-order-detail",
    name: "根据创建结果查询订单",
    type: "链路场景",
    source: "手工创建",
    priority: "P0",
    assertions: 4,
    status: "通过",
    duration: 134,
    lastRun: "12-28 19:46",
  },
];

export const initialRuns = [
  {
    id: "RUN-1048",
    name: "核心链路回归",
    status: "部分失败",
    operator: "本地演示",
    startedAt: "12-28 19:46",
    duration: "1.84s",
    passed: 7,
    failed: 1,
    total: 8,
    environment: "Mock / v1.4",
  },
  {
    id: "RUN-1047",
    name: "订单接口冒烟",
    status: "通过",
    operator: "本地演示",
    startedAt: "12-28 18:12",
    duration: "0.92s",
    passed: 6,
    failed: 0,
    total: 6,
    environment: "Mock / v1.4",
  },
  {
    id: "RUN-1046",
    name: "认证模块回归",
    status: "通过",
    operator: "本地演示",
    startedAt: "12-28 16:05",
    duration: "1.21s",
    passed: 11,
    failed: 0,
    total: 11,
    environment: "Mock / v1.4",
  },
  {
    id: "RUN-1045",
    name: "AI 新生成用例验证",
    status: "部分失败",
    operator: "本地演示",
    startedAt: "12-27 21:32",
    duration: "2.08s",
    passed: 8,
    failed: 2,
    total: 10,
    environment: "Mock / v1.4",
  },
];

export const flowNodesSeed = [
  {
    id: "flow-auth",
    type: "testNode",
    position: { x: 40, y: 180 },
    data: {
      caseId: "case-001",
      title: "获取访问令牌",
      method: "POST",
      path: "/auth/token",
      caseName: "使用正确账号密码登录",
      status: "idle",
      extract: "token = access_token",
      assertion: "status == 200",
    },
  },
  {
    id: "flow-user",
    type: "testNode",
    position: { x: 340, y: 74 },
    data: {
      caseId: "case-004",
      title: "查询用户详情",
      method: "GET",
      path: "/users/{id}",
      caseName: "查询有效用户",
      status: "idle",
      extract: "user_status = status",
      assertion: "status == active",
    },
  },
  {
    id: "flow-order",
    type: "testNode",
    position: { x: 340, y: 286 },
    data: {
      caseId: "case-006",
      title: "创建订单",
      method: "POST",
      path: "/orders",
      caseName: "创建合法订单",
      status: "idle",
      extract: "order_id = order_id",
      assertion: "status == pending",
    },
  },
  {
    id: "flow-order-detail",
    type: "testNode",
    position: { x: 660, y: 286 },
    data: {
      caseId: "case-008",
      title: "查询订单详情",
      method: "GET",
      path: "/orders/{orderId}",
      caseName: "根据创建结果查询订单",
      status: "idle",
      extract: "final_status = status",
      assertion: "order_id == {{order_id}}",
    },
  },
];

export const flowEdgesSeed = [
  {
    id: "edge-auth-user",
    source: "flow-auth",
    target: "flow-user",
    animated: false,
    markerEnd: { type: "arrowclosed" },
  },
  {
    id: "edge-auth-order",
    source: "flow-auth",
    target: "flow-order",
    animated: false,
    markerEnd: { type: "arrowclosed" },
  },
  {
    id: "edge-order-detail",
    source: "flow-order",
    target: "flow-order-detail",
    animated: false,
    markerEnd: { type: "arrowclosed" },
  },
];

export const methodOptions = ["ALL", "GET", "POST", "PUT", "DELETE"];

export const aiSuggestions = [
  {
    id: "ai-1",
    name: "请求体缺少必填字段 sku",
    type: "必填校验",
    reason: "契约中 requestBody 将 sku 标记为 required",
    assertions: 2,
  },
  {
    id: "ai-2",
    name: "购买数量等于边界上限 20",
    type: "边界值",
    reason: "quantity 的 maximum = 20",
    assertions: 3,
  },
  {
    id: "ai-3",
    name: "购买数量超过边界上限 21",
    type: "边界值",
    reason: "quantity 的 maximum = 20，需要验证越界拒绝",
    assertions: 3,
  },
  {
    id: "ai-4",
    name: "请求体 quantity 使用字符串",
    type: "类型异常",
    reason: "契约声明 quantity 为 integer",
    assertions: 2,
  },
];

export const sampleHistoryPoints = [62, 68, 71, 69, 78, 82, 86, 84, 89, 91, 93, 94];
