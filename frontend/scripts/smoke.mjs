import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const baseUrl = "http://127.0.0.1:5173";
const artifactDir = new URL("../artifacts/", import.meta.url);
await mkdir(artifactDir, { recursive: true });
const artifactPath = fileURLToPath(artifactDir);

const browser = await chromium.launch({
  executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: true,
});
const page = await browser.newPage({
  viewport: { width: 1440, height: 1000 },
  deviceScaleFactor: 1,
  reducedMotion: "reduce",
});

const runtimeErrors = [];
page.on("pageerror", (error) => runtimeErrors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") runtimeErrors.push(message.text());
});

await page.goto(baseUrl, { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });

await page.screenshot({
  path: join(artifactPath, "01-dashboard-desktop.png"),
  fullPage: true,
});

await page.getByRole("button", { name: "接口管理" }).click();
await page.getByRole("button", { name: "导入 OpenAPI" }).click();
await page
  .getByRole("button", { name: /使用内置 Petstore OpenAPI/ })
  .click();
await page.getByText("已从 内置示例 导入 4 个接口").waitFor();
await page.getByText("8 个接口", { exact: true }).waitFor();
await page.screenshot({
  path: join(artifactPath, "02-interfaces-desktop.png"),
  fullPage: true,
});

await page.getByRole("button", { name: "测试用例" }).click();
await page.getByRole("button", { name: "AI 生成用例" }).click();
await page
  .getByText("演示环境使用本地建议，不发起真实模型请求")
  .waitFor();
await page.waitForTimeout(100);
await page.screenshot({
  path: join(artifactPath, "03-ai-suggestions-desktop.png"),
  fullPage: true,
});
await page.getByRole("button", { name: /保存 4 条用例/ }).click();
await page.getByText("已保存 4 条待审核用例").waitFor();
await page.getByText("12", { exact: true }).first().waitFor();

await page.getByRole("button", { name: "场景编排" }).click();
await page.getByRole("button", { name: "运行场景" }).click();
await page
  .getByText("场景执行完成：4 个节点全部通过", { exact: true })
  .waitFor({ timeout: 8000 });
await page.screenshot({
  path: join(artifactPath, "04-flow-desktop.png"),
  fullPage: true,
});

await page.getByRole("button", { name: "执行报告" }).click();
await page.getByRole("button", { name: /响应/ }).first().click();
await page.getByRole("heading", { name: "请求与响应详情" }).waitFor();
await page.waitForTimeout(100);
await page.screenshot({
  path: join(artifactPath, "05-report-drawer-desktop.png"),
});
await page.getByRole("button", { name: "关闭" }).click();
await page.close();

const mobilePage = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  reducedMotion: "reduce",
});
mobilePage.on("pageerror", (error) => runtimeErrors.push(error.message));
mobilePage.on("console", (message) => {
  if (message.type() === "error") runtimeErrors.push(message.text());
});

await mobilePage.goto(baseUrl, { waitUntil: "networkidle" });
const mobileOverflow = await mobilePage.evaluate(
  () => document.documentElement.scrollWidth - window.innerWidth,
);
assert.ok(
  mobileOverflow <= 1,
  `Mobile page has ${mobileOverflow}px horizontal document overflow`,
);
await mobilePage.screenshot({
  path: join(artifactPath, "06-dashboard-mobile.png"),
  fullPage: true,
});

await mobilePage.getByRole("button", { name: "场景编排" }).click();
await mobilePage.locator(".react-flow__pane").waitFor();
await mobilePage.waitForTimeout(350);
const flowOverflow = await mobilePage.evaluate(
  () => document.documentElement.scrollWidth - window.innerWidth,
);
assert.ok(
  flowOverflow <= 1,
  `Mobile flow page has ${flowOverflow}px horizontal document overflow`,
);
await mobilePage.screenshot({
  path: join(artifactPath, "07-flow-mobile.png"),
  fullPage: true,
});

await mobilePage.getByRole("button", { name: "接口管理" }).click();
await mobilePage.getByText("接口目录", { exact: true }).waitFor();
const interfaceOverflow = await mobilePage.evaluate(
  () => document.documentElement.scrollWidth - window.innerWidth,
);
assert.ok(
  interfaceOverflow <= 1,
  `Mobile interface page has ${interfaceOverflow}px horizontal document overflow`,
);
await mobilePage.screenshot({
  path: join(artifactPath, "08-interfaces-mobile.png"),
  fullPage: true,
});

await mobilePage.getByRole("button", { name: "测试用例" }).click();
await mobilePage.getByText("全部用例", { exact: true }).waitFor();
const casesOverflow = await mobilePage.evaluate(
  () => document.documentElement.scrollWidth - window.innerWidth,
);
assert.ok(
  casesOverflow <= 1,
  `Mobile cases page has ${casesOverflow}px horizontal document overflow`,
);
await mobilePage.screenshot({
  path: join(artifactPath, "09-cases-mobile.png"),
  fullPage: true,
});

await mobilePage.getByRole("button", { name: "执行报告" }).click();
await mobilePage.getByText("执行历史", { exact: true }).waitFor();
const reportsOverflow = await mobilePage.evaluate(
  () => document.documentElement.scrollWidth - window.innerWidth,
);
assert.ok(
  reportsOverflow <= 1,
  `Mobile reports page has ${reportsOverflow}px horizontal document overflow`,
);
await mobilePage.screenshot({
  path: join(artifactPath, "10-reports-mobile.png"),
  fullPage: true,
});

assert.deepEqual(runtimeErrors, [], `Runtime errors: ${runtimeErrors.join("\n")}`);

console.log(
  JSON.stringify(
    {
      status: "passed",
      checks: [
        "OpenAPI import",
        "case generation",
        "flow execution",
        "report drawer",
        "desktop and mobile overflow",
        "runtime console errors",
      ],
      mobileOverflow,
      flowOverflow,
      interfaceOverflow,
      casesOverflow,
      reportsOverflow,
    },
    null,
    2,
  ),
);

await browser.close();
