import {
  Activity,
  ArrowRight,
  BarChart3,
  Bell,
  Braces,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CircleCheckBig,
  CircleDot,
  CirclePlay,
  Clock3,
  Code2,
  Copy,
  Database,
  Eye,
  FileJson2,
  FileUp,
  GitBranch,
  Globe2,
  GripVertical,
  KeyRound,
  Layers3,
  LayoutDashboard,
  ListChecks,
  LoaderCircle,
  Maximize2,
  MoreHorizontal,
  Network,
  PanelLeftClose,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  SquareStack,
  TerminalSquare,
  TestTube2,
  TriangleAlert,
  Upload,
  UserRound,
  WandSparkles,
  Workflow,
  X,
  Zap,
} from "lucide-react";
import {
  addEdge,
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  useEdgesState,
  useNodesState,
} from "@xyflow/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import YAML from "yaml";
import {
  aiSuggestions,
  flowEdgesSeed,
  flowNodesSeed,
  initialCases,
  initialInterfaces,
  initialRuns,
  methodOptions,
  sampleHistoryPoints,
  sampleOpenApi,
} from "./mockData";

const navItems = [
  { id: "dashboard", label: "项目概览", icon: LayoutDashboard },
  { id: "interfaces", label: "接口管理", icon: Braces },
  { id: "cases", label: "测试用例", icon: ListChecks },
  { id: "flow", label: "场景编排", icon: Network },
  { id: "reports", label: "执行报告", icon: BarChart3 },
];

const pageMeta = {
  dashboard: {
    eyebrow: "Petstore API / 质量概览",
    title: "项目概览",
    description: "接口、用例与执行质量的统一视图",
  },
  interfaces: {
    eyebrow: "Petstore API / 接口资产",
    title: "接口管理",
    description: "从 OpenAPI 契约同步接口定义和测试约束",
  },
  cases: {
    eyebrow: "Petstore API / 测试设计",
    title: "测试用例",
    description: "管理测试场景、断言规则和 AI 生成建议",
  },
  flow: {
    eyebrow: "Petstore API / 场景编排",
    title: "场景编排",
    description: "用节点和连线表达接口依赖与执行顺序",
  },
  reports: {
    eyebrow: "Petstore API / 执行分析",
    title: "执行报告",
    description: "查看运行结果、失败上下文和接口质量趋势",
  },
};

const methodClass = {
  GET: "method-get",
  POST: "method-post",
  PUT: "method-put",
  DELETE: "method-delete",
};

const statusClass = {
  通过: "status-pass",
  失败: "status-fail",
  待审核: "status-pending",
  执行中: "status-running",
  部分失败: "status-fail",
  尚未执行: "status-muted",
};

const statusIcon = {
  success: CheckCircle2,
  fail: CircleAlert,
  running: LoaderCircle,
  idle: CircleDot,
};

function useStoredState(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const stored = localStorage.getItem(key);
      return stored ? JSON.parse(stored) : initialValue;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue];
}

function delay(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function buildSample(schema) {
  if (!schema) return null;
  if (schema.example !== undefined) return schema.example;
  if (schema.enum?.length) return schema.enum[0];
  if (schema.type === "integer" || schema.type === "number") {
    return schema.minimum ?? 1;
  }
  if (schema.type === "boolean") return true;
  if (schema.type === "array") return [buildSample(schema.items)];
  if (schema.type === "object" || schema.properties) {
    return Object.fromEntries(
      Object.entries(schema.properties ?? {}).map(([name, property]) => [
        name,
        buildSample(property),
      ]),
    );
  }
  return schema.default ?? "demo";
}

function normalizeOpenApi(document) {
  if (!document?.paths || typeof document.paths !== "object") {
    throw new Error("未找到 OpenAPI 的 paths 字段");
  }

  const interfaces = [];
  const methods = ["get", "post", "put", "patch", "delete"];

  Object.entries(document.paths).forEach(([path, pathItem]) => {
    methods.forEach((method) => {
      const operation = pathItem?.[method];
      if (!operation) return;

      const requestBody =
        operation.requestBody?.content?.["application/json"]?.schema;
      const response =
        operation.responses?.["200"]?.content?.["application/json"]?.schema ??
        operation.responses?.["201"]?.content?.["application/json"]?.schema;
      const parameters = (operation.parameters ?? [])
        .filter((parameter) => parameter.in === "path" || parameter.in === "query")
        .map((parameter) => ({
          name: parameter.name,
          in: parameter.in,
          required: Boolean(parameter.required),
          value: String(buildSample(parameter.schema) ?? "value"),
        }));

      interfaces.push({
        id: `import-${method}-${path.replace(/[^a-zA-Z0-9]/g, "-")}-${interfaces.length}`,
        method: method.toUpperCase(),
        path,
        name: operation.summary || path,
        folder: operation.tags?.[0] || "导入接口",
        description:
          operation.description ||
          `从 ${document.info?.title || "OpenAPI"} 导入的接口定义。`,
        baseUrl: document.servers?.[0]?.url || "https://api.example.com",
        parameters,
        body: buildSample(requestBody),
        response: buildSample(response) ?? { ok: true },
        statusCode: operation.responses?.["201"] ? 201 : 200,
        coverage: Math.min(88 + interfaces.length * 2, 96),
      });
    });
  });

  if (!interfaces.length) {
    throw new Error("OpenAPI 文档中没有可导入的 HTTP 操作");
  }

  return interfaces;
}

function App() {
  const [activePage, setActivePage] = useState("dashboard");
  const [interfaces, setInterfaces] = useStoredState(
    "cts_interfaces_v1",
    initialInterfaces,
  );
  const [cases, setCases] = useStoredState("cts_cases_v1", initialCases);
  const [runs, setRuns] = useStoredState("cts_runs_v1", initialRuns);
  const [selectedInterfaceId, setSelectedInterfaceId] = useState(
    initialInterfaces[0].id,
  );
  const [isImportOpen, setImportOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [isRunningAll, setRunningAll] = useState(false);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((message, tone = "success") => {
    setToast({ message, tone });
  }, []);

  const handleImport = useCallback(
    (importedInterfaces, sourceName) => {
      setInterfaces((current) => [...importedInterfaces, ...current]);
      setSelectedInterfaceId(importedInterfaces[0].id);
      setImportOpen(false);
      setActivePage("interfaces");
      showToast(`已从 ${sourceName} 导入 ${importedInterfaces.length} 个接口`);
    },
    [setInterfaces, showToast],
  );

  const runCases = useCallback(
    async (caseIds, runName = "选中用例执行") => {
      const targets = cases.filter((item) => caseIds.includes(item.id));
      if (!targets.length) {
        showToast("请先选择要执行的用例", "warning");
        return;
      }

      setRunningAll(true);
      setCases((current) =>
        current.map((item) =>
          caseIds.includes(item.id) ? { ...item, status: "执行中" } : item,
        ),
      );
      await delay(900);

      let failed = 0;
      const finishedAt = new Date();
      const timeLabel = finishedAt.toLocaleTimeString("zh-CN", {
        hour: "2-digit",
        minute: "2-digit",
      });
      setCases((current) =>
        current.map((item) => {
          if (!caseIds.includes(item.id)) return item;
          const isFailure =
            item.id === "case-005" ||
            item.name.includes("非整数") ||
            item.name.includes("异常");
          if (isFailure) failed += 1;
          return {
            ...item,
            status: isFailure ? "失败" : "通过",
            duration: 108 + Math.floor(Math.random() * 90),
            lastRun: timeLabel,
          };
        }),
      );

      const passed = targets.length - failed;
      setRuns((current) => [
        {
          id: `RUN-${1049 + current.length}`,
          name: runName,
          status: failed ? "部分失败" : "通过",
          operator: "本地演示",
          startedAt: timeLabel,
          duration: `${(0.4 + targets.length * 0.17).toFixed(2)}s`,
          passed,
          failed,
          total: targets.length,
          environment: "Mock / v1.4",
        },
        ...current,
      ]);
      setRunningAll(false);
      showToast(
        failed
          ? `执行完成：${passed} 通过，${failed} 失败`
          : `执行完成：${passed} 条用例全部通过`,
        failed ? "warning" : "success",
      );
    },
    [cases, setCases, setRuns, showToast],
  );

  const createCases = useCallback(
    (newCases) => {
      setCases((current) => [...newCases, ...current]);
      showToast(`已保存 ${newCases.length} 条待审核用例`);
    },
    [setCases, showToast],
  );

  const currentMeta = pageMeta[activePage];

  const page = useMemo(() => {
    if (activePage === "dashboard") {
      return (
        <DashboardPage
          interfaces={interfaces}
          cases={cases}
          runs={runs}
          onNavigate={setActivePage}
          onRunAll={() => runCases(cases.map((item) => item.id), "全量回归")}
          isRunningAll={isRunningAll}
        />
      );
    }
    if (activePage === "interfaces") {
      return (
        <InterfacesPage
          interfaces={interfaces}
          selectedId={selectedInterfaceId}
          onSelect={setSelectedInterfaceId}
          onImport={() => setImportOpen(true)}
          showToast={showToast}
        />
      );
    }
    if (activePage === "cases") {
      return (
        <CasesPage
          cases={cases}
          interfaces={interfaces}
          onRun={runCases}
          onCreateCases={createCases}
          isRunning={isRunningAll}
          showToast={showToast}
        />
      );
    }
    if (activePage === "flow") {
      return (
        <FlowPage
          cases={cases}
          onRunComplete={(summary) => {
            const timeLabel = new Date().toLocaleTimeString("zh-CN", {
              hour: "2-digit",
              minute: "2-digit",
            });
            setRuns((current) => [
              {
                id: `RUN-${1049 + current.length}`,
                name: "场景编排执行",
                status: summary.failed ? "部分失败" : "通过",
                operator: "本地演示",
                startedAt: timeLabel,
                duration: summary.duration,
                passed: summary.passed,
                failed: summary.failed,
                total: summary.total,
                environment: "Mock / v1.4",
              },
              ...current,
            ]);
          }}
          showToast={showToast}
        />
      );
    }
    return (
      <ReportsPage
        runs={runs}
        cases={cases}
        showToast={showToast}
      />
    );
  }, [
    activePage,
    cases,
    createCases,
    interfaces,
    isRunningAll,
    runCases,
    runs,
    selectedInterfaceId,
    setRuns,
    showToast,
  ]);

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        interfaceCount={interfaces.length}
        caseCount={cases.length}
      />
      <div className="workspace">
        <header className="topbar">
          <div className="page-heading">
            <span>{currentMeta.eyebrow}</span>
            <div className="page-heading-row">
              <h1>{currentMeta.title}</h1>
              <span className="demo-chip">
                <CircleDot size={11} />
                本地演示
              </span>
            </div>
            <p>{currentMeta.description}</p>
          </div>
          <div className="topbar-actions">
            <button className="search-trigger" type="button">
              <Search size={16} />
              <span>搜索接口或用例</span>
              <kbd>⌘ K</kbd>
            </button>
            <button className="icon-button" type="button" aria-label="通知">
              <Bell size={18} />
              <span className="notification-dot" />
            </button>
            <button
              className="button button-secondary import-top-button"
              type="button"
              onClick={() => setImportOpen(true)}
            >
              <FileUp size={16} />
              导入 OpenAPI
            </button>
            <button
              className="button button-primary"
              type="button"
              onClick={() =>
                runCases(
                  cases
                    .filter((item) => item.status !== "待审核")
                    .map((item) => item.id),
                  "快速回归",
                )
              }
              disabled={isRunningAll}
            >
              {isRunningAll ? (
                <LoaderCircle className="spin" size={16} />
              ) : (
                <Play size={16} fill="currentColor" />
              )}
              运行回归
            </button>
          </div>
        </header>
        <main className="main-content">{page}</main>
      </div>

      {isImportOpen && (
        <ImportModal
          onClose={() => setImportOpen(false)}
          onImport={handleImport}
        />
      )}

      {toast && (
        <div className={`toast toast-${toast.tone}`}>
          {toast.tone === "warning" ? (
            <TriangleAlert size={17} />
          ) : (
            <CircleCheckBig size={17} />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

function Sidebar({ activePage, onNavigate, interfaceCount, caseCount }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">
          <Workflow size={20} />
        </div>
        <div className="brand-copy">
          <strong>契约测试台</strong>
          <span>API TEST STUDIO</span>
        </div>
        <button className="sidebar-collapse" type="button" aria-label="收起导航">
          <PanelLeftClose size={17} />
        </button>
      </div>

      <button className="project-switcher" type="button">
        <div className="project-avatar">P</div>
        <div>
          <span>当前项目</span>
          <strong>Petstore API</strong>
        </div>
        <ChevronDown size={15} />
      </button>

      <nav className="primary-nav" aria-label="主要导航">
        <span className="nav-section-label">测试工作台</span>
        {navItems.map((item) => {
          const Icon = item.icon;
          const counter =
            item.id === "interfaces"
              ? interfaceCount
              : item.id === "cases"
                ? caseCount
                : null;
          return (
            <button
              key={item.id}
              className={`nav-item ${activePage === item.id ? "is-active" : ""}`}
              type="button"
              aria-label={item.label}
              onClick={() => onNavigate(item.id)}
            >
              <Icon size={18} strokeWidth={1.9} />
              <span>{item.label}</span>
              {counter !== null && <em>{counter}</em>}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-bottom">
        <div className="environment-card">
          <div className="environment-heading">
            <span className="live-dot" />
            Mock 环境在线
          </div>
          <span>v1.4 · 本地数据</span>
        </div>
        <button className="nav-item settings-item" type="button">
          <Settings2 size={18} />
          <span>项目设置</span>
        </button>
        <div className="profile-row">
          <div className="profile-avatar">
            <UserRound size={17} />
          </div>
          <div>
            <strong>本地演示</strong>
            <span>项目所有者</span>
          </div>
          <MoreHorizontal size={17} />
        </div>
      </div>
    </aside>
  );
}

function DashboardPage({
  interfaces,
  cases,
  runs,
  onNavigate,
  onRunAll,
  isRunningAll,
}) {
  const completedCases = cases.filter((item) => item.status === "通过" || item.status === "失败");
  const passedCases = completedCases.filter((item) => item.status === "通过");
  const passRate = completedCases.length
    ? Math.round((passedCases.length / completedCases.length) * 100)
    : 0;
  const avgCoverage = Math.round(
    interfaces.reduce((total, item) => total + item.coverage, 0) /
      Math.max(interfaces.length, 1),
  );
  const latestFailed = runs[0]?.failed ?? 0;

  return (
    <div className="page-stack">
      <section className="overview-band">
        <div className="overview-intro">
          <span className="section-kicker">项目健康度</span>
          <div className="health-score">
            <strong>稳定</strong>
            <span className="health-pill">
              <ShieldCheck size={14} />
              契约校验已开启
            </span>
          </div>
          <p>最近同步 OpenAPI 3.0.3，4 个接口存在测试基线。</p>
        </div>
        <div className="metric-list">
          <Metric label="接口资产" value={interfaces.length} note="REST 接口" />
          <Metric label="测试用例" value={cases.length} note={`${cases.filter((item) => item.status === "待审核").length} 条待审核`} />
          <Metric label="最近通过率" value={`${passRate}%`} note={`${latestFailed} 条失败`} tone="accent" />
          <Metric label="字段覆盖率" value={`${avgCoverage}%`} note="较上周 +6%" />
        </div>
      </section>

      <section className="dashboard-grid">
        <div className="panel trend-panel">
          <PanelHeader
            title="质量趋势"
            meta="最近 12 次执行"
            action={
              <button className="text-button" type="button" onClick={() => onNavigate("reports")}>
                查看报告 <ArrowRight size={14} />
              </button>
            }
          />
          <div className="trend-summary">
            <div>
              <strong>94.2%</strong>
              <span>执行通过率</span>
            </div>
            <span className="positive-change">
              <Activity size={14} />
              连续 4 次提升
            </span>
          </div>
          <TrendChart />
          <div className="chart-labels">
            <span>12-19</span>
            <span>12-22</span>
            <span>12-25</span>
            <span>12-28</span>
          </div>
        </div>

        <div className="panel quick-panel">
          <PanelHeader title="快速开始" meta="从契约到执行" />
          <button className="quick-action" type="button" onClick={() => onNavigate("interfaces")}>
            <span className="quick-icon quick-icon-teal">
              <FileJson2 size={19} />
            </span>
            <span>
              <strong>检查接口契约</strong>
              <small>4 个接口 · 12 个字段约束</small>
            </span>
            <ChevronRight size={16} />
          </button>
          <button className="quick-action" type="button" onClick={() => onNavigate("cases")}>
            <span className="quick-icon quick-icon-orange">
              <WandSparkles size={19} />
            </span>
            <span>
              <strong>审核 AI 生成用例</strong>
              <small>1 条建议等待处理</small>
            </span>
            <ChevronRight size={16} />
          </button>
          <button className="quick-action" type="button" onClick={() => onNavigate("flow")}>
            <span className="quick-icon quick-icon-yellow">
              <Network size={19} />
            </span>
            <span>
              <strong>打开核心链路</strong>
              <small>4 个节点 · 3 条依赖</small>
            </span>
            <ChevronRight size={16} />
          </button>
          <button
            className="button button-primary run-wide-button"
            type="button"
            onClick={onRunAll}
            disabled={isRunningAll}
          >
            {isRunningAll ? (
              <LoaderCircle className="spin" size={16} />
            ) : (
              <Zap size={16} />
            )}
            运行全部回归
          </button>
        </div>
      </section>

      <section className="dashboard-lower-grid">
        <div className="panel recent-panel">
          <PanelHeader
            title="最近执行"
            meta={`${runs.length} 条记录`}
            action={
              <button className="icon-text-button" type="button" onClick={() => onNavigate("reports")}>
                全部记录 <ArrowRight size={14} />
              </button>
            }
          />
          <div className="run-list">
            {runs.slice(0, 4).map((run) => (
              <button
                className="run-row"
                key={run.id}
                type="button"
                onClick={() => onNavigate("reports")}
              >
                <span className={`run-status-icon ${statusClass[run.status]}`}>
                  {run.status === "通过" ? (
                    <Check size={15} />
                  ) : (
                    <TriangleAlert size={15} />
                  )}
                </span>
                <span className="run-main">
                  <strong>{run.name}</strong>
                  <small>{run.id} · {run.environment}</small>
                </span>
                <span className="run-counts">
                  <b>{run.passed}</b> / {run.total}
                </span>
                <span className={`status-tag ${statusClass[run.status]}`}>
                  {run.status}
                </span>
                <span className="run-time">{run.startedAt}</span>
                <ChevronRight size={15} />
              </button>
            ))}
          </div>
        </div>

        <div className="panel coverage-panel">
          <PanelHeader title="接口覆盖" meta="按接口统计" />
          <div className="coverage-list">
            {interfaces.slice(0, 4).map((api) => (
              <button
                key={api.id}
                type="button"
                className="coverage-row"
                onClick={() => onNavigate("interfaces")}
              >
                <span className={`method-badge ${methodClass[api.method]}`}>
                  {api.method}
                </span>
                <span className="coverage-main">
                  <span>
                    <strong>{api.path}</strong>
                    <em>{api.coverage}%</em>
                  </span>
                  <span className="coverage-track">
                    <i style={{ width: `${api.coverage}%` }} />
                  </span>
                </span>
              </button>
            ))}
          </div>
          <div className="coverage-footnote">
            <Database size={15} />
            数据来自 OpenAPI 字段与已审核用例
          </div>
        </div>
      </section>
    </div>
  );
}

function Metric({ label, value, note, tone = "" }) {
  return (
    <div className={`metric ${tone ? `metric-${tone}` : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </div>
  );
}

function TrendChart() {
  const points = sampleHistoryPoints
    .map((value, index) => {
      const x = 16 + index * (568 / (sampleHistoryPoints.length - 1));
      const y = 142 - ((value - 55) / 45) * 112;
      return `${x},${y}`;
    })
    .join(" ");
  const fillPoints = `16,156 ${points} 584,156`;

  return (
    <svg className="trend-chart" viewBox="0 0 600 170" role="img" aria-label="最近执行通过率趋势">
      <defs>
        <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#16766f" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#16766f" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[34, 74, 114, 154].map((y) => (
        <line key={y} x1="16" y1={y} x2="584" y2={y} className="chart-gridline" />
      ))}
      <polygon points={fillPoints} fill="url(#trendFill)" />
      <polyline points={points} className="chart-line" />
      <circle cx="584" cy="24.2" r="5" className="chart-endpoint" />
      <circle cx="584" cy="24.2" r="10" className="chart-endpoint-ring" />
    </svg>
  );
}

function InterfacesPage({
  interfaces,
  selectedId,
  onSelect,
  onImport,
  showToast,
}) {
  const [query, setQuery] = useState("");
  const [method, setMethod] = useState("ALL");
  const [activeTab, setActiveTab] = useState("request");
  const [sending, setSending] = useState(false);
  const selected =
    interfaces.find((item) => item.id === selectedId) ?? interfaces[0];

  const filtered = interfaces.filter((api) => {
    const matchesQuery = `${api.name} ${api.path} ${api.folder}`
      .toLowerCase()
      .includes(query.toLowerCase());
    const matchesMethod = method === "ALL" || api.method === method;
    return matchesQuery && matchesMethod;
  });

  const sendRequest = async () => {
    setSending(true);
    await delay(700);
    setSending(false);
    showToast(`请求完成 · ${selected.statusCode} · ${selected.id === "if-user-detail" ? 142 : 118} ms`);
  };

  return (
    <div className="interface-workspace">
      <aside className="panel api-list-panel">
        <div className="api-list-top">
          <div>
            <span className="section-kicker">接口目录</span>
            <strong>{interfaces.length} 个接口</strong>
          </div>
          <button className="icon-button small" type="button" onClick={onImport} aria-label="导入接口">
            <Plus size={17} />
          </button>
        </div>
        <label className="search-input">
          <Search size={15} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索路径或用例"
          />
        </label>
        <div className="method-filter">
          {methodOptions.map((item) => (
            <button
              key={item}
              type="button"
              className={method === item ? "is-active" : ""}
              onClick={() => setMethod(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="api-list">
          {filtered.length ? (
            filtered.map((api) => (
              <button
                key={api.id}
                type="button"
                className={`api-list-row ${selected?.id === api.id ? "is-active" : ""}`}
                onClick={() => onSelect(api.id)}
              >
                <span className={`method-badge ${methodClass[api.method]}`}>
                  {api.method}
                </span>
                <span className="api-list-copy">
                  <strong>{api.path}</strong>
                  <small>{api.name}</small>
                </span>
                <ChevronRight size={14} />
              </button>
            ))
          ) : (
            <div className="empty-state compact">
              <Search size={23} />
              <strong>没有匹配的接口</strong>
              <span>尝试修改关键词或请求方法</span>
            </div>
          )}
        </div>
      </aside>

      <section className="panel api-detail">
        {selected ? (
          <>
            <div className="api-detail-head">
              <div className="api-title-line">
                <span className={`method-badge large ${methodClass[selected.method]}`}>
                  {selected.method}
                </span>
                <div>
                  <h2>{selected.path}</h2>
                  <p>{selected.name}</p>
                </div>
              </div>
              <div className="api-head-actions">
                <span className="contract-synced">
                  <CheckCircle2 size={14} />
                  契约已同步
                </span>
                <button className="icon-button" type="button" aria-label="更多操作">
                  <MoreHorizontal size={18} />
                </button>
              </div>
            </div>

            <div className="api-meta-band">
              <span>
                <Globe2 size={15} />
                {selected.baseUrl}
              </span>
              <span>
                <Layers3 size={15} />
                {selected.folder}
              </span>
              <span>
                <ShieldCheck size={15} />
                OpenAPI 3.0
              </span>
              <span>
                <Activity size={15} />
                覆盖率 {selected.coverage}%
              </span>
            </div>

            <div className="detail-tabs">
              {[
                ["request", "请求与参数"],
                ["response", "响应定义"],
                ["contract", "契约详情"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={activeTab === id ? "is-active" : ""}
                  onClick={() => setActiveTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>

            {activeTab === "request" && (
              <RequestBuilder api={selected} sending={sending} onSend={sendRequest} />
            )}
            {activeTab === "response" && (
              <div className="tab-content-single">
                <div className="code-surface">
                  <CodeSurfaceHeader label={`HTTP ${selected.statusCode}`} />
                  <pre>{JSON.stringify(selected.response, null, 2)}</pre>
                </div>
                <div className="schema-callout">
                  <Braces size={18} />
                  <div>
                    <strong>响应结构已纳入契约校验</strong>
                    <span>执行时默认校验状态码、Content-Type 和 JSON Schema。</span>
                  </div>
                  <button className="text-button" type="button">查看规则</button>
                </div>
              </div>
            )}
            {activeTab === "contract" && (
              <div className="contract-overview">
                <div className="contract-stat">
                  <span>路径参数</span>
                  <strong>{selected.parameters.length}</strong>
                </div>
                <div className="contract-stat">
                  <span>请求字段</span>
                  <strong>{Object.keys(selected.body ?? {}).length}</strong>
                </div>
                <div className="contract-stat">
                  <span>响应字段</span>
                  <strong>{Object.keys(selected.response ?? {}).length}</strong>
                </div>
                <div className="contract-stat">
                  <span>关联用例</span>
                  <strong>{Math.max(2, selected.coverage > 80 ? 3 : 2)}</strong>
                </div>
                <div className="code-surface contract-code">
                  <CodeSurfaceHeader label="OpenAPI Operation" />
                  <pre>{JSON.stringify(
                    {
                      method: selected.method.toLowerCase(),
                      path: selected.path,
                      summary: selected.name,
                      parameters: selected.parameters,
                      requestBody: selected.body,
                      responses: { [selected.statusCode]: "schema validated" },
                    },
                    null,
                    2,
                  )}</pre>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="empty-state">
            <Braces size={28} />
            <strong>接口列表为空</strong>
            <span>导入 OpenAPI 文件后即可查看接口详情。</span>
            <button className="button button-primary" type="button" onClick={onImport}>
              <Upload size={16} />
              导入接口
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

function RequestBuilder({ api, onSend, sending }) {
  const pathValue = api.parameters.find((item) => item.in === "path");
  const queryParams = api.parameters.filter((item) => item.in === "query");
  const curl = `curl --request ${api.method} \\\n  --url '${api.baseUrl}${api.path.replace(
    /\{([^}]+)\}/g,
    (_, name) =>
      api.parameters.find((parameter) => parameter.name === name)?.value ?? "",
  )}' \\\n  --header 'Authorization: Bearer {{token}}'`;

  return (
    <div className="request-layout">
      <div className="request-builder">
        <div className="request-url-bar">
          <span className={`method-badge large ${methodClass[api.method]}`}>
            {api.method}
          </span>
          <div className="url-preview">
            <Globe2 size={15} />
            <span>{api.baseUrl}</span>
            <strong>
              {api.path.replace(
                /\{([^}]+)\}/g,
                (_, name) => `{{${name}}}`,
              )}
            </strong>
          </div>
          <button className="button button-primary send-button" type="button" onClick={onSend} disabled={sending}>
            {sending ? <LoaderCircle className="spin" size={15} /> : <Play size={15} fill="currentColor" />}
            {sending ? "发送中" : "发送"}
          </button>
        </div>

        <div className="request-section">
          <div className="request-section-head">
            <span>路径参数</span>
            <span>{pathValue ? 1 : 0}</span>
          </div>
          {pathValue ? (
            <div className="parameter-row">
              <span className="parameter-name">{pathValue.name}</span>
              <span className="required-chip">必填</span>
              <span className="parameter-source">path</span>
              <input defaultValue={pathValue.value} />
            </div>
          ) : (
            <div className="inline-empty">该接口没有路径参数</div>
          )}
        </div>

        <div className="request-section">
          <div className="request-section-head">
            <span>Query 参数</span>
            <span>{queryParams.length}</span>
          </div>
          {queryParams.length ? (
            queryParams.map((parameter) => (
              <div className="parameter-row" key={parameter.name}>
                <span className="parameter-name">{parameter.name}</span>
                <span className="optional-chip">可选</span>
                <span className="parameter-source">query</span>
                <input defaultValue={parameter.value} />
              </div>
            ))
          ) : (
            <div className="inline-empty">该接口没有 Query 参数</div>
          )}
        </div>

        {api.body && (
          <div className="request-section">
            <div className="request-section-head">
              <span>JSON 请求体</span>
              <span className="body-content-type">application/json</span>
            </div>
            <div className="code-surface request-body-code">
              <CodeSurfaceHeader label="Body" />
              <pre>{JSON.stringify(api.body, null, 2)}</pre>
            </div>
          </div>
        )}
      </div>

      <aside className="request-side">
        <div className="request-side-block">
          <div className="side-block-head">
            <span>公共请求头</span>
            <ShieldCheck size={15} />
          </div>
          <div className="key-value-row">
            <span>Authorization</span>
            <code>Bearer {"{{token}}"}</code>
          </div>
          <div className="key-value-row">
            <span>X-Trace-ID</span>
            <code>auto</code>
          </div>
        </div>
        <div className="request-side-block">
          <div className="side-block-head">
            <span>断言预览</span>
            <SlidersHorizontal size={15} />
          </div>
          <div className="assertion-line">
            <CheckCircle2 size={14} />
            <span>状态码等于 {api.statusCode}</span>
          </div>
          <div className="assertion-line">
            <CheckCircle2 size={14} />
            <span>响应符合 JSON Schema</span>
          </div>
          <div className="assertion-line">
            <CheckCircle2 size={14} />
            <span>响应时间小于 800ms</span>
          </div>
        </div>
        <div className="code-surface curl-code">
          <CodeSurfaceHeader label="cURL" />
          <pre>{curl}</pre>
        </div>
      </aside>
    </div>
  );
}

function CasesPage({
  cases,
  interfaces,
  onRun,
  onCreateCases,
  isRunning,
  showToast,
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("全部");
  const [selectedIds, setSelectedIds] = useState([]);
  const [aiOpen, setAiOpen] = useState(false);
  const [selectedInterface, setSelectedInterface] = useState(
    interfaces.find((item) => item.path === "/orders")?.id ?? interfaces[0]?.id,
  );

  const filtered = cases.filter((item) => {
    const api = interfaces.find((entry) => entry.id === item.interfaceId);
    const matchesQuery = `${item.name} ${api?.path ?? ""}`
      .toLowerCase()
      .includes(query.toLowerCase());
    const matchesStatus = statusFilter === "全部" || item.status === statusFilter;
    return matchesQuery && matchesStatus;
  });

  const allSelected = filtered.length > 0 && filtered.every((item) => selectedIds.includes(item.id));

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds((current) =>
        current.filter((id) => !filtered.some((item) => item.id === id)),
      );
    } else {
      setSelectedIds((current) => [
        ...new Set([...current, ...filtered.map((item) => item.id)]),
      ]);
    }
  };

  const saveSuggestions = (suggestions) => {
    const target = interfaces.find((item) => item.id === selectedInterface);
    const created = suggestions.map((suggestion, index) => ({
      id: `generated-${Date.now()}-${index}`,
      interfaceId: selectedInterface,
      name: suggestion.name,
      type: suggestion.type,
      source: "AI 辅助",
      priority: "P1",
      assertions: suggestion.assertions,
      status: "待审核",
      duration: null,
      lastRun: "尚未执行",
    }));
    onCreateCases(created);
    setAiOpen(false);
  };

  return (
    <div className="page-stack">
      <section className="case-summary-row">
        <div className="case-summary-item">
          <span>全部用例</span>
          <strong>{cases.length}</strong>
        </div>
        <div className="case-summary-item">
          <span>P0 核心</span>
          <strong>{cases.filter((item) => item.priority === "P0").length}</strong>
        </div>
        <div className="case-summary-item">
          <span>AI 辅助</span>
          <strong>{cases.filter((item) => item.source === "AI 辅助").length}</strong>
        </div>
        <div className="case-summary-item">
          <span>待审核</span>
          <strong className="accent-number">{cases.filter((item) => item.status === "待审核").length}</strong>
        </div>
        <span className="summary-divider" />
        <div className="case-summary-note">
          <ShieldCheck size={16} />
          AI 生成内容需人工审核后才能进入正式回归集
        </div>
      </section>

      <section className="panel case-panel">
        <div className="case-toolbar">
          <div className="case-toolbar-left">
            <label className="search-input case-search">
              <Search size={15} />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索用例或接口路径"
              />
            </label>
            <div className="segmented-control">
              {["全部", "通过", "失败", "待审核"].map((item) => (
                <button
                  key={item}
                  className={statusFilter === item ? "is-active" : ""}
                  type="button"
                  onClick={() => setStatusFilter(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
          <div className="case-toolbar-actions">
            <button
              className="button button-secondary"
              type="button"
              onClick={() =>
                onRun(
                  selectedIds.length
                    ? selectedIds
                    : filtered.map((item) => item.id),
                  selectedIds.length ? "选中用例执行" : "用例集执行",
                )
              }
              disabled={isRunning || !filtered.length}
            >
              {isRunning ? <LoaderCircle className="spin" size={15} /> : <CirclePlay size={15} />}
              执行
            </button>
            <button className="button button-ai" type="button" onClick={() => setAiOpen(true)}>
              <Sparkles size={16} />
              AI 生成用例
            </button>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table cases-table">
            <thead>
              <tr>
                <th className="checkbox-cell">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label="全选用例"
                  />
                </th>
                <th>用例名称</th>
                <th>关联接口</th>
                <th>场景类型</th>
                <th>来源</th>
                <th>优先级</th>
                <th>断言</th>
                <th>状态</th>
                <th>最近执行</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((testCase) => {
                const api = interfaces.find((item) => item.id === testCase.interfaceId);
                return (
                  <tr key={testCase.id} className={selectedIds.includes(testCase.id) ? "is-selected" : ""}>
                    <td className="checkbox-cell">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(testCase.id)}
                        onChange={() =>
                          setSelectedIds((current) =>
                            current.includes(testCase.id)
                              ? current.filter((id) => id !== testCase.id)
                              : [...current, testCase.id],
                          )
                        }
                        aria-label={`选择 ${testCase.name}`}
                      />
                    </td>
                    <td>
                      <div className="case-name-cell">
                        <strong>{testCase.name}</strong>
                        <small>{testCase.id}</small>
                      </div>
                    </td>
                    <td>
                      <div className="api-path-cell">
                        <span className={`method-dot ${methodClass[api?.method ?? "GET"]}`} />
                        <code>{api?.path ?? "接口已移除"}</code>
                      </div>
                    </td>
                    <td><span className="plain-tag">{testCase.type}</span></td>
                    <td>
                      <span className={`source-tag ${testCase.source === "AI 辅助" ? "source-ai" : ""}`}>
                        {testCase.source === "AI 辅助" && <Sparkles size={12} />}
                        {testCase.source}
                      </span>
                    </td>
                    <td><span className={`priority-tag priority-${testCase.priority}`}>{testCase.priority}</span></td>
                    <td>{testCase.assertions} 条</td>
                    <td>
                      <span className={`status-tag ${statusClass[testCase.status]}`}>
                        {testCase.status === "执行中" && <LoaderCircle className="spin" size={12} />}
                        {testCase.status}
                      </span>
                    </td>
                    <td>
                      <div className="last-run-cell">
                        <span>{testCase.lastRun}</span>
                        {testCase.duration && <small>{testCase.duration}ms</small>}
                      </div>
                    </td>
                    <td>
                      <button
                        className="table-more"
                        type="button"
                        aria-label="用例操作"
                        onClick={() => showToast("用例操作菜单已准备，可在正式版接入编辑与复制")}
                      >
                        <MoreHorizontal size={17} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="table-footer">
          <span>共 {filtered.length} 条用例</span>
          <span>已选择 {selectedIds.length} 条</span>
        </div>
      </section>

      {aiOpen && (
        <AiCaseModal
          interfaces={interfaces}
          selectedInterface={selectedInterface}
          onInterfaceChange={setSelectedInterface}
          onClose={() => setAiOpen(false)}
          onSave={saveSuggestions}
        />
      )}
    </div>
  );
}

function AiCaseModal({
  interfaces,
  selectedInterface,
  onInterfaceChange,
  onClose,
  onSave,
}) {
  const [selected, setSelected] = useState(aiSuggestions.map((item) => item.id));
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState(true);
  const api = interfaces.find((item) => item.id === selectedInterface);

  const regenerate = async () => {
    setGenerating(true);
    setGenerated(false);
    await delay(900);
    setGenerating(false);
    setGenerated(true);
    setSelected(aiSuggestions.map((item) => item.id));
  };

  const handleSave = () => {
    onSave(aiSuggestions.filter((item) => selected.includes(item.id)));
  };

  return (
    <ModalShell className="ai-modal" onClose={onClose}>
      <div className="modal-head ai-modal-head">
        <div>
          <span className="ai-kicker"><Sparkles size={13} />契约辅助生成</span>
          <h2>生成测试场景建议</h2>
          <p>结合接口字段约束与规则模板生成建议，结果必须人工审核。</p>
        </div>
        <button className="modal-close" type="button" onClick={onClose} aria-label="关闭">
          <X size={19} />
        </button>
      </div>
      <div className="modal-body ai-modal-body">
        <div className="ai-context-bar">
          <div className="field-group flex-field">
            <label>目标接口</label>
            <select value={selectedInterface} onChange={(event) => onInterfaceChange(event.target.value)}>
              {interfaces.map((item) => (
                <option value={item.id} key={item.id}>
                  {item.method} {item.path}
                </option>
              ))}
            </select>
          </div>
          <div className="ai-contract-info">
            <span>{api?.name}</span>
            <small>{api?.parameters.length + Object.keys(api?.body ?? {}).length} 个可分析字段</small>
          </div>
          <button className="button button-secondary" type="button" onClick={regenerate} disabled={generating}>
            <RefreshCw className={generating ? "spin" : ""} size={15} />
            重新生成
          </button>
        </div>

        <div className="ai-model-note">
          <div>
            <ShieldCheck size={16} />
            <span>演示环境使用本地建议，不发起真实模型请求</span>
          </div>
          <span className="source-tag source-ai"><Sparkles size={12} />规则 + AI</span>
        </div>

        {generating ? (
          <div className="ai-loading">
            <LoaderCircle className="spin" size={25} />
            <strong>正在分析契约约束</strong>
            <span>提取字段类型、必填项和边界条件</span>
          </div>
        ) : (
          <div className="suggestion-list">
            {generated &&
              aiSuggestions.map((suggestion, index) => {
                const isSelected = selected.includes(suggestion.id);
                return (
                  <button
                    key={suggestion.id}
                    type="button"
                    className={`suggestion-row ${isSelected ? "is-selected" : ""}`}
                    onClick={() =>
                      setSelected((current) =>
                        current.includes(suggestion.id)
                          ? current.filter((id) => id !== suggestion.id)
                          : [...current, suggestion.id],
                      )
                    }
                  >
                    <span className="suggestion-check">
                      {isSelected && <Check size={13} />}
                    </span>
                    <span className="suggestion-main">
                      <span className="suggestion-title">
                        <strong>{suggestion.name}</strong>
                        <span className="plain-tag">{suggestion.type}</span>
                      </span>
                      <small>{suggestion.reason}</small>
                    </span>
                    <span className="suggestion-meta">
                      <span><Braces size={13} />{suggestion.assertions} 条断言</span>
                      <code>AI-{String(index + 1).padStart(2, "0")}</code>
                    </span>
                  </button>
                );
              })}
          </div>
        )}
      </div>
      <div className="modal-footer">
        <div className="modal-footer-note">
          <CircleAlert size={15} />
          生成建议默认为待审核状态
        </div>
        <div className="modal-footer-actions">
          <button className="button button-secondary" type="button" onClick={onClose}>取消</button>
          <button className="button button-ai" type="button" onClick={handleSave} disabled={!selected.length || generating}>
            <Check size={15} />
            保存 {selected.length} 条用例
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

function TestFlowNode({ data, selected }) {
  const StatusIcon = statusIcon[data.status] ?? CircleDot;
  return (
    <div
      className={`flow-node ${selected ? "is-selected" : ""} flow-node-${data.status}`}
    >
      <Handle type="target" position={Position.Left} className="flow-handle" />
      <div className="flow-node-head">
        <span className={`method-badge ${methodClass[data.method]}`}>{data.method}</span>
        <span className={`node-status node-status-${data.status}`}>
          <StatusIcon size={13} className={data.status === "running" ? "spin" : ""} />
          {data.status === "success"
            ? "通过"
            : data.status === "fail"
              ? "失败"
              : data.status === "running"
                ? "执行中"
                : "待执行"}
        </span>
      </div>
      <strong>{data.title}</strong>
      <code>{data.path}</code>
      <div className="flow-node-foot">
        <span><TerminalSquare size={12} />{data.extract}</span>
      </div>
      <Handle type="source" position={Position.Right} className="flow-handle" />
    </div>
  );
}

const nodeTypes = { testNode: TestFlowNode };

function FlowPage({ cases, onRunComplete, showToast }) {
  const seededNodes = useMemo(
    () =>
      flowNodesSeed.map((node) => ({
        ...node,
        data: { ...node.data },
      })),
    [],
  );
  const seededEdges = useMemo(
    () =>
      flowEdgesSeed.map((edge) => ({
        ...edge,
        markerEnd: { type: MarkerType.ArrowClosed },
        type: "smoothstep",
      })),
    [],
  );
  const [nodes, setNodes, onNodesChange] = useNodesState(seededNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(seededEdges);
  const [selectedNodeId, setSelectedNodeId] = useState(seededNodes[0].id);
  const [running, setRunning] = useState(false);
  const [runProgress, setRunProgress] = useState(0);
  const selectedNode = nodes.find((node) => node.id === selectedNodeId) ?? nodes[0];

  const onConnect = useCallback(
    (connection) =>
      setEdges((current) =>
        addEdge(
          {
            ...connection,
            type: "smoothstep",
            markerEnd: { type: MarkerType.ArrowClosed },
          },
          current,
        ),
      ),
    [setEdges],
  );

  const addNode = () => {
    const unusedCase =
      cases.find(
        (item) =>
          !nodes.some((node) => node.data.caseId === item.id) &&
          item.status !== "待审核",
      ) ?? cases[0];
    if (!unusedCase) {
      showToast("没有更多可添加的用例", "warning");
      return;
    }
    const id = `flow-added-${Date.now()}`;
    const apiPath =
      unusedCase.name.includes("订单")
        ? "/orders/{orderId}"
        : "/resources/{id}";
    const newNode = {
      id,
      type: "testNode",
      position: {
        x: 120 + (nodes.length % 3) * 260,
        y: 460 + Math.floor(nodes.length / 3) * 150,
      },
      data: {
        caseId: unusedCase.id,
        title: unusedCase.name,
        method: "GET",
        path: apiPath,
        caseName: unusedCase.name,
        status: "idle",
        extract: "value = data",
        assertion: "status == 200",
      },
    };
    setNodes((current) => [...current, newNode]);
    setSelectedNodeId(id);
    showToast("已添加一个待连接节点");
  };

  const resetFlow = () => {
    setNodes((current) =>
      current.map((node) => ({
        ...node,
        data: { ...node.data, status: "idle" },
      })),
    );
    setEdges((current) =>
      current.map((edge) => ({ ...edge, animated: false })),
    );
    setRunProgress(0);
  };

  const runFlow = async () => {
    if (running) return;
    const order = topologicalOrder(nodes, edges);
    if (!order) {
      showToast("场景存在循环依赖，无法执行", "warning");
      return;
    }
    resetFlow();
    setRunning(true);
    let completed = 0;
    for (const id of order) {
      setNodes((current) =>
        current.map((node) =>
          node.id === id
            ? { ...node, data: { ...node.data, status: "running" } }
            : node,
        ),
      );
      await delay(620);
      setNodes((current) =>
        current.map((node) =>
          node.id === id
            ? { ...node, data: { ...node.data, status: "success" } }
            : node,
        ),
      );
      setEdges((current) =>
        current.map((edge) =>
          edge.source === id ? { ...edge, animated: true } : edge,
        ),
      );
      completed += 1;
      setRunProgress(Math.round((completed / order.length) * 100));
    }
    await delay(300);
    setRunning(false);
    onRunComplete({
      passed: order.length,
      failed: 0,
      total: order.length,
      duration: `${(order.length * 0.62).toFixed(1)}s`,
    });
    showToast(`场景执行完成：${order.length} 个节点全部通过`);
  };

  return (
    <div className="flow-page">
      <section className="flow-summary">
        <div>
          <span className="section-kicker">当前场景</span>
          <strong>核心业务链路</strong>
          <span className="scenario-status"><CheckCircle2 size={13} />依赖检查通过</span>
        </div>
        <div className="flow-summary-metrics">
          <span><SquareStack size={15} />{nodes.length} 个节点</span>
          <span><GitBranch size={15} />{edges.length} 条依赖</span>
          <span><ShieldCheck size={15} />0 个冲突</span>
        </div>
      </section>

      <section className="panel flow-workspace">
        <div className="flow-toolbar">
          <div className="flow-toolbar-left">
            <button className="button button-secondary" type="button" onClick={addNode}>
              <Plus size={15} />
              添加用例节点
            </button>
            <button className="button button-ghost" type="button" onClick={resetFlow}>
              <RotateCcw size={15} />
              重置状态
            </button>
            <span className="toolbar-divider" />
            <button className="icon-text-button muted" type="button" onClick={() => showToast("布局已优化")}>
              <Maximize2 size={15} />
              自动布局
            </button>
          </div>
          <div className="flow-toolbar-right">
            {running && (
              <span className="flow-progress">
                <span className="progress-track"><i style={{ width: `${runProgress}%` }} /></span>
                {runProgress}%
              </span>
            )}
            <button className="button button-ghost" type="button" onClick={() => showToast("场景草稿已保存")}>
              <Save size={15} />
              保存
            </button>
            <button className="button button-primary" type="button" onClick={runFlow} disabled={running}>
              {running ? <LoaderCircle className="spin" size={15} /> : <Play size={15} fill="currentColor" />}
              {running ? "执行中" : "运行场景"}
            </button>
          </div>
        </div>
        <div className="flow-body">
          <div className="flow-canvas">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={(_, node) => setSelectedNodeId(node.id)}
              fitView
              fitViewOptions={{ padding: 0.12 }}
              minZoom={0.35}
              maxZoom={1.3}
              proOptions={{ hideAttribution: true }}
            >
              <Background color="#d8dfdc" gap={22} size={1.2} />
              <Controls showInteractive={false} position="bottom-left" />
              <MiniMap
                position="bottom-right"
                nodeColor={(node) =>
                  node.data.status === "success"
                    ? "#168176"
                    : node.data.status === "running"
                      ? "#d99b22"
                      : "#aab4b0"
                }
                maskColor="rgba(244, 247, 246, .72)"
                pannable
                zoomable
              />
            </ReactFlow>
          </div>
          <aside className="node-inspector">
            <div className="inspector-head">
              <div>
                <span>节点检查器</span>
                <strong>{selectedNode?.data.title}</strong>
              </div>
              <button className="icon-button small" type="button" onClick={() => showToast("节点已复制")} aria-label="复制节点">
                <Copy size={16} />
              </button>
            </div>
            {selectedNode ? (
              <>
                <div className="inspector-api-card">
                  <span className={`method-badge ${methodClass[selectedNode.data.method]}`}>
                    {selectedNode.data.method}
                  </span>
                  <code>{selectedNode.data.path}</code>
                </div>
                <div className="inspector-section">
                  <label>执行用例</label>
                  <div className="readonly-field">{selectedNode.data.caseName}</div>
                </div>
                <div className="inspector-section">
                  <label>变量提取</label>
                  <code className="config-code">{selectedNode.data.extract}</code>
                </div>
                <div className="inspector-section">
                  <label>成功断言</label>
                  <code className="config-code">{selectedNode.data.assertion}</code>
                </div>
                <div className="inspector-section">
                  <div className="inspector-label-row">
                    <label>执行策略</label>
                    <span className="plain-tag">顺序</span>
                  </div>
                  <div className="strategy-row">
                    <Clock3 size={15} />
                    <span>超时 5 秒 · 失败后停止</span>
                  </div>
                </div>
                <div className="inspector-validation">
                  <ShieldCheck size={16} />
                  <span>节点配置完整，可加入执行计划</span>
                </div>
              </>
            ) : (
              <div className="inline-empty">选择画布中的节点查看配置</div>
            )}
          </aside>
        </div>
      </section>
    </div>
  );
}

function topologicalOrder(nodes, edges) {
  const indegree = new Map(nodes.map((node) => [node.id, 0]));
  const adjacency = new Map(nodes.map((node) => [node.id, []]));

  edges.forEach((edge) => {
    if (!indegree.has(edge.source) || !indegree.has(edge.target)) return;
    indegree.set(edge.target, indegree.get(edge.target) + 1);
    adjacency.get(edge.source).push(edge.target);
  });

  const queue = nodes
    .filter((node) => indegree.get(node.id) === 0)
    .map((node) => node.id);
  const order = [];

  while (queue.length) {
    const id = queue.shift();
    order.push(id);
    adjacency.get(id).forEach((target) => {
      indegree.set(target, indegree.get(target) - 1);
      if (indegree.get(target) === 0) queue.push(target);
    });
  }

  return order.length === nodes.length ? order : null;
}

function ReportsPage({ runs, cases, showToast }) {
  const [selectedRunId, setSelectedRunId] = useState(runs[0]?.id);
  const [responseOpen, setResponseOpen] = useState(false);
  const run = runs.find((item) => item.id === selectedRunId) ?? runs[0];
  const passRate = run ? Math.round((run.passed / Math.max(run.total, 1)) * 100) : 0;
  const reportCases = cases.filter((item) => item.status !== "待审核").slice(0, 8);

  return (
    <div className="reports-layout">
      <aside className="panel report-list-panel">
        <div className="report-list-head">
          <div>
            <span className="section-kicker">执行历史</span>
            <strong>{runs.length} 次运行</strong>
          </div>
          <button className="icon-button small" type="button" aria-label="刷新执行记录">
            <RefreshCw size={15} />
          </button>
        </div>
        <div className="report-list">
          {runs.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`report-list-row ${selectedRunId === item.id ? "is-active" : ""}`}
              onClick={() => setSelectedRunId(item.id)}
            >
              <span className={`report-run-dot ${statusClass[item.status]}`}>
                {item.status === "通过" ? <Check size={13} /> : <TriangleAlert size={13} />}
              </span>
              <span>
                <strong>{item.name}</strong>
                <small>{item.id} · {item.startedAt}</small>
              </span>
              <span className={`status-tag ${statusClass[item.status]}`}>{item.status}</span>
            </button>
          ))}
        </div>
      </aside>

      <section className="report-detail-stack">
        {run && (
          <>
            <div className="panel report-hero">
              <div className="report-title">
                <span className="section-kicker">{run.environment}</span>
                <h2>{run.name}</h2>
                <p>{run.id} · 由 {run.operator} 执行</p>
              </div>
              <div className="report-kpis">
                <div className="report-kpi accent">
                  <span>通过率</span>
                  <strong>{passRate}%</strong>
                </div>
                <div className="report-kpi">
                  <span>通过</span>
                  <strong>{run.passed}</strong>
                </div>
                <div className="report-kpi danger">
                  <span>失败</span>
                  <strong>{run.failed}</strong>
                </div>
                <div className="report-kpi">
                  <span>总耗时</span>
                  <strong>{run.duration}</strong>
                </div>
              </div>
            </div>

            <div className="report-grid">
              <div className="panel report-result-panel">
                <PanelHeader
                  title="执行明细"
                  meta={`${reportCases.length} 条用例`}
                  action={
                    <button className="icon-text-button" type="button" onClick={() => showToast("报告已导出到演示下载队列")}>
                      <FileUp size={14} />
                      导出报告
                    </button>
                  }
                />
                <div className="table-scroll">
                  <table className="data-table report-table">
                    <thead>
                      <tr>
                        <th>用例</th>
                        <th>接口</th>
                        <th>状态</th>
                        <th>耗时</th>
                        <th>断言</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {reportCases.map((testCase) => (
                        <tr key={testCase.id}>
                          <td>
                            <strong className="report-case-name">{testCase.name}</strong>
                            <small className="report-case-id">{testCase.id}</small>
                          </td>
                          <td><code className="table-path">{testCase.name.includes("订单") ? "/orders" : testCase.name.includes("用户") ? "/users/{id}" : "/auth/token"}</code></td>
                          <td>
                            <span className={`status-tag ${statusClass[testCase.status]}`}>{testCase.status}</span>
                          </td>
                          <td>{testCase.duration ?? 124}ms</td>
                          <td>{testCase.assertions} / {testCase.assertions}</td>
                          <td>
                            <button className="icon-text-button" type="button" onClick={() => setResponseOpen(true)}>
                              <Eye size={14} />响应
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <aside className="report-side-stack">
                <div className="panel report-side-panel">
                  <PanelHeader title="质量摘要" meta="自动分析" />
                  <div className="quality-summary">
                    <div className="quality-ring" style={{ "--score": `${passRate}%` }}>
                      <strong>{passRate}</strong>
                      <span>质量分</span>
                    </div>
                    <div className="quality-notes">
                      <span><CheckCircle2 size={15} />核心状态断言完整</span>
                      <span><CheckCircle2 size={15} />契约响应校验通过</span>
                      <span className="warning"><TriangleAlert size={15} />1 条类型异常未处理</span>
                    </div>
                  </div>
                </div>
                <div className="panel report-side-panel">
                  <PanelHeader title="执行环境" meta="Mock" />
                  <div className="environment-detail">
                    <div><span>基础地址</span><code>api.demo.local</code></div>
                    <div><span>契约版本</span><strong>OpenAPI 3.0.3</strong></div>
                    <div><span>执行模式</span><strong>顺序执行</strong></div>
                    <div><span>数据隔离</span><span className="status-tag status-pass">已开启</span></div>
                  </div>
                </div>
              </aside>
            </div>
          </>
        )}
      </section>

      {responseOpen && (
        <ResponseDrawer onClose={() => setResponseOpen(false)} />
      )}
    </div>
  );
}

function ResponseDrawer({ onClose }) {
  return (
    <div className="drawer-layer" role="presentation" onMouseDown={onClose}>
      <aside className="response-drawer" onMouseDown={(event) => event.stopPropagation()}>
        <div className="drawer-head">
          <div>
            <span className="section-kicker">执行上下文</span>
            <h2>请求与响应详情</h2>
          </div>
          <button className="modal-close" type="button" onClick={onClose} aria-label="关闭">
            <X size={19} />
          </button>
        </div>
        <div className="drawer-meta">
          <span className="status-tag status-pass">200 OK</span>
          <span>142 ms</span>
          <span>1.2 KB</span>
        </div>
        <div className="drawer-section">
          <h3>General</h3>
          <div className="kv-grid">
            <span>Request URL</span>
            <code>https://api.demo.local/users/1001</code>
            <span>Trace ID</span>
            <code>demo-e3b0c442</code>
            <span>Content-Type</span>
            <code>application/json</code>
          </div>
        </div>
        <div className="drawer-section">
          <div className="drawer-section-head">
            <h3>Response Body</h3>
            <button className="icon-button small" type="button" onClick={() => navigator.clipboard?.writeText(JSON.stringify({ id: 1001, name: "演示用户", status: "active" }, null, 2))} aria-label="复制响应">
              <Copy size={15} />
            </button>
          </div>
          <div className="code-surface drawer-code">
            <pre>{JSON.stringify({ id: 1001, name: "演示用户", status: "active" }, null, 2)}</pre>
          </div>
        </div>
        <div className="drawer-section">
          <h3>Assertions</h3>
          <div className="assertion-result-list">
            <div><CheckCircle2 size={15} /><span>状态码等于 200</span><em>通过</em></div>
            <div><CheckCircle2 size={15} /><span>$.status 等于 active</span><em>通过</em></div>
            <div><CheckCircle2 size={15} /><span>响应时间小于 800ms</span><em>142ms</em></div>
          </div>
        </div>
      </aside>
    </div>
  );
}

function ImportModal({ onClose, onImport }) {
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef(null);

  const parseContent = (content, name) => {
    try {
      const parsed = YAML.parse(content);
      const imported = normalizeOpenApi(parsed);
      onImport(imported, name);
    } catch (parseError) {
      setError(parseError.message || "无法解析该 OpenAPI 文件");
    }
  };

  const readFile = async (file) => {
    if (!file) return;
    setError("");
    const text = await file.text();
    parseContent(text, file.name);
  };

  return (
    <ModalShell className="import-modal" onClose={onClose}>
      <div className="modal-head">
        <div>
          <span className="section-kicker">契约接入</span>
          <h2>导入 OpenAPI</h2>
          <p>支持 OpenAPI 3.x 的 JSON 或 YAML 文件。</p>
        </div>
        <button className="modal-close" type="button" onClick={onClose} aria-label="关闭">
          <X size={19} />
        </button>
      </div>
      <div className="modal-body">
        <button
          className={`drop-zone ${dragging ? "is-dragging" : ""}`}
          type="button"
          onClick={() => fileRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            readFile(event.dataTransfer.files?.[0]);
          }}
        >
          <span className="drop-icon"><FileUp size={26} /></span>
          <strong>拖入 OpenAPI 文件，或点击选择</strong>
          <span>JSON / YAML · 建议文件小于 10 MB</span>
          <input
            ref={fileRef}
            type="file"
            accept=".json,.yaml,.yml,application/json,text/yaml"
            hidden
            onChange={(event) => readFile(event.target.files?.[0])}
          />
        </button>
        {error && (
          <div className="import-error">
            <CircleAlert size={16} />
            {error}
          </div>
        )}
        <div className="import-divider"><span>或</span></div>
        <button
          className="sample-import"
          type="button"
          onClick={() => {
            const imported = normalizeOpenApi(sampleOpenApi);
            onImport(imported, "内置示例");
          }}
        >
          <span className="sample-icon"><FileJson2 size={21} /></span>
          <span>
            <strong>使用内置 Petstore OpenAPI</strong>
            <small>包含认证、用户和订单共 4 个接口</small>
          </span>
          <ArrowRight size={17} />
        </button>
      </div>
      <div className="modal-footer">
        <div className="modal-footer-note">
          <ShieldCheck size={15} />
          导入仅解析接口结构，不会发送业务请求
        </div>
        <button className="button button-secondary" type="button" onClick={onClose}>取消</button>
      </div>
    </ModalShell>
  );
}

function ModalShell({ children, onClose, className = "" }) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="modal-layer" role="presentation" onMouseDown={onClose}>
      <section
        className={`modal-card ${className}`}
        role="dialog"
        aria-modal="true"
        onMouseDown={(event) => event.stopPropagation()}
      >
        {children}
      </section>
    </div>
  );
}

function PanelHeader({ title, meta, action }) {
  return (
    <div className="panel-header">
      <div>
        <h3>{title}</h3>
        {meta && <span>{meta}</span>}
      </div>
      {action}
    </div>
  );
}

function CodeSurfaceHeader({ label }) {
  return (
    <div className="code-header">
      <span>{label}</span>
      <div className="code-dots"><i /><i /><i /></div>
    </div>
  );
}

export default App;
