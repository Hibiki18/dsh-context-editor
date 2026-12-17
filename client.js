window.__ModuleLoader__.load({ id: "dsh-context-editor", factory(require) { const module = { exports: {} };
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name2 in all)
    __defProp(target, name2, { get: all[name2], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// ui/plugin.jsx
var plugin_exports = {};
__export(plugin_exports, {
  default: () => plugin_default
});
module.exports = __toCommonJS(plugin_exports);
var import_react5 = __toESM(require("react"), 1);
var import_react_dom = require("react-dom");

// ui/Editor.jsx
var import_react4 = __toESM(require("react"), 1);

// ui/api.js
var url = new URL("api/dsh-context-editor/", document.baseURI);
async function api(endpoint, data, signal) {
  const res = await fetch(new URL(endpoint, url), {
    method: "POST",
    cache: "no-store",
    credentials: "same-origin",
    signal: AbortSignal.any([signal, AbortSignal.timeout(endpoint === "summarize" ? 13e4 : 45e3)]),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });
  const result = await res.json().catch(() => null);
  if (!res.ok || !result) {
    throw new Error(result?.error ?? "无法读取上下文接口（" + res.status + "），请检查插件是否已启用，或重启 DSH。");
  }
  return result;
}
async function fork(ctx, sessionId, atSeq, text) {
  const workspace = ctx.get("uiWorkspace");
  const sessions = ctx.get("sessions");
  if (!workspace?.forkSession || !workspace?.openSession || text && !sessions?.using) {
    throw new Error("此客户端没有启用会话分支服务。");
  }
  let created;
  try {
    const child = await workspace.forkSession(sessionId, (id) => {
      created = id;
    }, { atSeq, allowMigration: false });
    if (text) {
      await sessions.using(child, { source: "controllerOperation" }, async (ref) => {
        const { session } = await ref.ready;
        const result = await session.prompt([{ type: "text", text }], "queue");
        if (!result.ok) throw new Error("发送失败");
      });
    }
    workspace.openSession(child);
  } catch {
    if (created) {
      workspace.openSession(created);
      throw new Error("已创建分支，后续步骤未完成。请查看新会话，勿重复发送。");
    }
    throw new Error("未能创建分支。请确认当前会话已加载且工作区仍然可用。");
  }
}

// ui/parts.jsx
var import_react = __toESM(require("react"), 1);
var paths = {
  layers: "M3 7l9-5 9 5-9 5-9-5Zm0 5 9 5 9-5M3 17l9 5 9-5",
  edit: "M14 5l5 5M4 16 17 3a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L8 20l-5 1 1-5ZM13 21h8",
  close: "M6 6l12 12M6 18 18 6",
  refresh: "M20 11a8 8 0 1 0-1 5M20 4v7h-7",
  fork: "M6 18V7M6 16Q6 12 12 12T18 6M3 4a3 3 0 1 0 6 0 3 3 0 1 0-6 0M15 4a3 3 0 1 0 6 0 3 3 0 1 0-6 0M3 20a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  search: "M17 17l5 5M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0",
  history: "M3 11a9 9 0 1 1 1 6M3 4v7h7M12 7v5l3 2",
  auto: "M4 6h4m4 0h8M4 12h10m4 0h2M4 18h2m4 0h10M8 4v4h4V4ZM14 10v4h4v-4ZM6 16v4h4v-4Z",
  user: "M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21a8 7 0 0 1 16 0",
  assistant: "M11 3c1 6 2 8 8 9-6 1-7 3-8 9-1-6-2-8-8-9 6-1 7-3 8-9Zm8 0v5m-2.5-2.5h5",
  tool: "M8 6l-6 6 6 6m8-12 6 6-6 6M14 4l-4 16",
  system: "M12 2 4 5v6c0 5 4 9 8 11 4-2 8-6 8-11V5ZM9 12l2 2 4-5",
  context: "M4 4h16v16H4zM8 9l3 3-3 3m5 0h3",
  developer: "M5 7h14M8 12h8M10 17h4",
  lock: "M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3",
  summary: "M5 3h14v18H5ZM8 8h8M8 12h8M8 16h4",
  omitted: "M3 3l18 18M10 6c5-1 9 2 12 6l-3 4m-3 2C10 20 5 16 2 12l4-5",
  prune: "M4 4l6 6H4m6 0V4m10 16-6-6h6m-6 0v6",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  back: "M20 12H4m6-6-6 6 6 6",
  check: "m4 12 5 5L20 6",
  info: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 11v5m0-9v.5",
  copy: "M9 9h11v12H9zM6 15H4V3h11v3",
  plus: "M12 5v14M5 12h14"
};
function Icon({ name: name2, size = 16 }) {
  return /* @__PURE__ */ import_react.default.createElement(
    "svg",
    {
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "1.75",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      "aria-hidden": "true"
    },
    /* @__PURE__ */ import_react.default.createElement("path", { d: paths[name2] ?? paths.lock })
  );
}
function Btn({ children, icon, look = "", ...props }) {
  return /* @__PURE__ */ import_react.default.createElement("button", { type: "button", className: "ce-btn " + look, ...props }, icon && /* @__PURE__ */ import_react.default.createElement(Icon, { name: icon }), children);
}
function Role({ row }) {
  return /* @__PURE__ */ import_react.default.createElement("span", { className: "ce-avatar ce-" + row.kind }, /* @__PURE__ */ import_react.default.createElement(Icon, { name: row.kind, size: 17 }));
}
var num = (n) => Number(n ?? 0).toLocaleString("zh-CN");
var date = (ms) => new Date(ms).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
function Note({ children, warn }) {
  return /* @__PURE__ */ import_react.default.createElement("div", { className: "ce-note" + (warn ? " ce-warn" : "") }, /* @__PURE__ */ import_react.default.createElement(Icon, { name: "info" }), /* @__PURE__ */ import_react.default.createElement("div", null, children));
}

// ui/Browser.jsx
var import_react2 = __toESM(require("react"), 1);
var filters = [
  ["all", "全部"],
  ["conversation", "仅对话"],
  ["user", "用户"],
  ["assistant", "助手"],
  ["tool", "工具"],
  ["summary", "摘要"],
  ["omitted", "已排除"],
  ["locked", "系统与环境"],
  ["changed", "已修改"]
];
var category = (r) => ["user", "assistant", "tool", "summary"].includes(r.kind) ? r.kind : "other";
function Meter({ data }) {
  const amounts = { user: 0, assistant: 0, tool: 0, summary: 0, other: Math.max(0, data.total - data.surface) };
  for (const row of data.rows) amounts[category(row)] += row.tokens;
  const total = Math.max(data.total, data.surface, data.windowSize ?? 0, 1);
  const percent = data.windowSize ? Math.round(data.total * 1e3 / data.windowSize) / 10 : null;
  const keys = { user: "用户", assistant: "助手", tool: "工具", summary: "摘要", other: "系统与其他" };
  return /* @__PURE__ */ import_react2.default.createElement("div", { className: "ce-meter" }, /* @__PURE__ */ import_react2.default.createElement("div", { className: "ce-usage" }, /* @__PURE__ */ import_react2.default.createElement("div", null, /* @__PURE__ */ import_react2.default.createElement("strong", null, num(data.total)), !!data.windowSize && " / " + num(data.windowSize), " tokens"), /* @__PURE__ */ import_react2.default.createElement("span", { className: percent >= 80 ? "ce-hot" : "" }, percent === null ? "预估用量" : "已用 " + percent + "%")), /* @__PURE__ */ import_react2.default.createElement("div", { className: "ce-track", title: "基于宿主计量的估算值，实际用量取决于模型和请求" }, Object.keys(keys).map((k) => /* @__PURE__ */ import_react2.default.createElement("span", { key: k, className: "ce-fill ce-color-" + k, style: { width: amounts[k] / total * 100 + "%" } }))), /* @__PURE__ */ import_react2.default.createElement("div", { className: "ce-legend" }, Object.keys(keys).filter((k) => amounts[k] > 0).map((k) => /* @__PURE__ */ import_react2.default.createElement("span", { key: k }, /* @__PURE__ */ import_react2.default.createElement("i", { className: "ce-color-" + k }), keys[k], " ", num(amounts[k])))));
}
function Browser({ data, current, focus, checked, choose, busy, action, selectTools, clear, reveal }) {
  const [filter, setFilter] = (0, import_react2.useState)("all");
  const [query, setQuery] = (0, import_react2.useState)("");
  const [page, setPage] = (0, import_react2.useState)(0);
  const [order, setOrder] = (0, import_react2.useState)("index");
  const currentRef = (0, import_react2.useRef)(null);
  const listRef = (0, import_react2.useRef)(null);
  const term = query.toLowerCase().trim();
  const rows = data.rows.filter((r) => {
    if (filter === "changed" && r.versionId == null) return false;
    if (filter === "locked" && (category(r) !== "other" || r.kind === "omitted")) return false;
    if (filter === "conversation" && category(r) === "other") return false;
    if (!["all", "changed", "locked", "conversation"].includes(filter) && r.kind !== filter) return false;
    return !term || [r.preview, r.type, r.tool, "#" + r.seq, ...r.tools].join(" ").toLowerCase().includes(term);
  });
  if (order === "size") rows.sort((a, b) => b.tokens - a.tokens);
  const size = 80;
  const last = Math.max(0, Math.ceil(rows.length / size) - 1);
  const p = Math.min(last, page);
  const shown = rows.slice(p * size, (p + 1) * size);
  const selected = data.rows.filter((r) => checked.has(r.seq));
  const onlyTools = selected.length > 0 && selected.every((r) => r.kind === "tool");
  const canPrune = data.aiEditing && data.rows.some((r) => r.kind === "tool" && r.chars > 1e3 && r.selectable);
  (0, import_react2.useEffect)(() => {
    setFilter("all");
    setQuery("");
    setOrder("index");
    setPage(Math.max(0, Math.floor(data.rows.findIndex((r) => r.seq === current) / size)));
    const frame = requestAnimationFrame(() => currentRef.current?.scrollIntoView({ block: "center" }));
    return () => cancelAnimationFrame(frame);
  }, [reveal]);
  (0, import_react2.useEffect)(() => {
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [page, filter, term, order]);
  return /* @__PURE__ */ import_react2.default.createElement("section", { className: "ce-browser", "aria-label": "上下文列表" }, /* @__PURE__ */ import_react2.default.createElement("div", { className: "ce-filters" }, /* @__PURE__ */ import_react2.default.createElement("label", { className: "ce-search" }, /* @__PURE__ */ import_react2.default.createElement(Icon, { name: "search" }), /* @__PURE__ */ import_react2.default.createElement(
    "input",
    {
      type: "search",
      value: query,
      "aria-label": "搜索消息预览",
      placeholder: "搜索预览、工具或编号",
      onChange: (e) => {
        setQuery(e.target.value);
        setPage(0);
      }
    }
  )), /* @__PURE__ */ import_react2.default.createElement("select", { value: filter, "aria-label": "消息类型", onChange: (e) => {
    setFilter(e.target.value);
    setPage(0);
  } }, filters.map(([k, s]) => /* @__PURE__ */ import_react2.default.createElement("option", { key: k, value: k }, s)))), /* @__PURE__ */ import_react2.default.createElement("div", { className: "ce-line ce-list-head" }, /* @__PURE__ */ import_react2.default.createElement("span", null, rows.length, " 条内容"), /* @__PURE__ */ import_react2.default.createElement("select", { value: order, "aria-label": "排序方式", onChange: (e) => {
    setOrder(e.target.value);
    setPage(0);
  } }, /* @__PURE__ */ import_react2.default.createElement("option", { value: "index" }, "上下文顺序"), /* @__PURE__ */ import_react2.default.createElement("option", { value: "size" }, "用量从高到低")), /* @__PURE__ */ import_react2.default.createElement("span", { className: "ce-space" }), canPrune && /* @__PURE__ */ import_react2.default.createElement(Btn, { icon: "prune", look: "ce-link", title: "选中所有超过 1,000 字符的工具结果", disabled: busy, onClick: selectTools }, "选中长输出")), /* @__PURE__ */ import_react2.default.createElement("div", { ref: listRef, className: "ce-list" }, shown.map((r) => /* @__PURE__ */ import_react2.default.createElement(
    "div",
    {
      className: "ce-row" + (current === r.seq ? " is-current" : "") + (checked.has(r.seq) ? " is-checked" : ""),
      key: r.seq,
      ref: current === r.seq ? currentRef : null
    },
    r.selectable ? /* @__PURE__ */ import_react2.default.createElement(
      "input",
      {
        type: "checkbox",
        "aria-label": "选择第 " + (r.index + 1) + " 条",
        checked: checked.has(r.seq),
        title: "按住 Shift 可按上下文顺序连续选择",
        disabled: busy,
        onChange: (e) => choose(r, e.nativeEvent.shiftKey)
      }
    ) : /* @__PURE__ */ import_react2.default.createElement("span", { className: "ce-locked", title: "受保护或已排除" }, /* @__PURE__ */ import_react2.default.createElement(Icon, { name: "lock", size: 13 })),
    /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", "aria-pressed": current === r.seq, disabled: busy, onClick: () => focus(r.seq) }, /* @__PURE__ */ import_react2.default.createElement(Role, { row: r }), /* @__PURE__ */ import_react2.default.createElement("div", { className: "ce-row-body" }, /* @__PURE__ */ import_react2.default.createElement("div", { className: "ce-line" }, /* @__PURE__ */ import_react2.default.createElement("b", null, r.tool || (r.tools.length ? "工具调用" : r.type)), r.versionId != null && r.kind !== "omitted" && /* @__PURE__ */ import_react2.default.createElement("i", { className: "ce-badge" }, "已改"), /* @__PURE__ */ import_react2.default.createElement("span", { className: "ce-space" }), /* @__PURE__ */ import_react2.default.createElement("small", { title: "预估 tokens" }, num(r.tokens))), /* @__PURE__ */ import_react2.default.createElement("div", { className: "ce-snippet" }, r.preview)))
  )), !shown.length && /* @__PURE__ */ import_react2.default.createElement("div", { className: "ce-empty" }, data.rows.length ? "没有匹配的消息" : "发出第一条消息后，可在这里查看上下文。")), last > 0 && /* @__PURE__ */ import_react2.default.createElement("div", { className: "ce-line ce-pages" }, /* @__PURE__ */ import_react2.default.createElement(Btn, { look: "ce-link", disabled: !p, onClick: () => setPage(p - 1) }, "上一页"), /* @__PURE__ */ import_react2.default.createElement("span", null, p + 1, " / ", last + 1), /* @__PURE__ */ import_react2.default.createElement(Btn, { look: "ce-link", disabled: p >= last, onClick: () => setPage(p + 1) }, "下一页")), /* @__PURE__ */ import_react2.default.createElement("div", { className: "ce-batch" }, !selected.length ? /* @__PURE__ */ import_react2.default.createElement("span", null, "勾选多条消息可批量处理，按住 Shift 可连续选择。") : /* @__PURE__ */ import_react2.default.createElement(import_react2.default.Fragment, null, /* @__PURE__ */ import_react2.default.createElement("div", { className: "ce-line" }, /* @__PURE__ */ import_react2.default.createElement("b", null, "已选 ", selected.length, " 条"), /* @__PURE__ */ import_react2.default.createElement("span", null, "约 ", num(selected.reduce((n, r) => n + r.tokens, 0)), " tokens"), /* @__PURE__ */ import_react2.default.createElement("span", { className: "ce-space" }), /* @__PURE__ */ import_react2.default.createElement(Btn, { look: "ce-link", disabled: busy, onClick: clear }, "清空")), /* @__PURE__ */ import_react2.default.createElement("div", { className: "ce-line" }, onlyTools && data.aiEditing && /* @__PURE__ */ import_react2.default.createElement(Btn, { icon: "prune", look: "ce-primary", disabled: busy, onClick: () => action("prune") }, "精简"), /* @__PURE__ */ import_react2.default.createElement(Btn, { icon: "summary", look: onlyTools ? "" : "ce-primary", disabled: busy, onClick: () => action("summary") }, "合并摘要"), /* @__PURE__ */ import_react2.default.createElement(Btn, { icon: "omitted", disabled: busy, onClick: () => action("exclude") }, "排除")))));
}
function History({ data, current, open, busy }) {
  return /* @__PURE__ */ import_react2.default.createElement("section", { className: "ce-browser" }, /* @__PURE__ */ import_react2.default.createElement("div", { className: "ce-list-head" }, "共 ", data.history.length, " 次修改 · 最近修改在前"), /* @__PURE__ */ import_react2.default.createElement("div", { className: "ce-list" }, data.history.map((v) => /* @__PURE__ */ import_react2.default.createElement(
    "button",
    {
      key: v.id,
      className: "ce-version" + (v.id === current ? " is-current" : ""),
      disabled: busy,
      onClick: () => open(v)
    },
    /* @__PURE__ */ import_react2.default.createElement(Icon, { name: "history", size: 19 }),
    /* @__PURE__ */ import_react2.default.createElement("span", null, /* @__PURE__ */ import_react2.default.createElement("b", null, v.title), /* @__PURE__ */ import_react2.default.createElement("small", null, date(v.time), " · ", v.count, " 条")),
    /* @__PURE__ */ import_react2.default.createElement("span", { className: "ce-space" }),
    /* @__PURE__ */ import_react2.default.createElement("small", null, v.canUndo ? v.superseded ? "可恢复" : "可撤销" : "分支恢复")
  )), !data.history.length && /* @__PURE__ */ import_react2.default.createElement("div", { className: "ce-empty" }, "还没有修改记录")));
}

// ui/Panels.jsx
var import_react3 = __toESM(require("react"), 1);
function Header({ title, back, children, busy }) {
  return /* @__PURE__ */ import_react3.default.createElement("div", { className: "ce-line ce-subhead" }, back && /* @__PURE__ */ import_react3.default.createElement(Btn, { title: "返回", "aria-label": "返回", icon: "back", disabled: busy, look: "ce-icon", onClick: back }), /* @__PURE__ */ import_react3.default.createElement("h3", null, title), /* @__PURE__ */ import_react3.default.createElement("span", { className: "ce-space" }), children);
}
function Detail({ row, detail, data, action, version, busy, inform }) {
  if (!row) return /* @__PURE__ */ import_react3.default.createElement("div", { className: "ce-empty" }, /* @__PURE__ */ import_react3.default.createElement(Icon, { name: "layers", size: 38 }), "选择一条记录查看模型上下文");
  const copied = async () => {
    try {
      await navigator.clipboard.writeText(detail.display);
      inform("已复制展示的内容。");
    } catch {
      inform("无法访问剪贴板，请选中文字后复制。");
    }
  };
  return /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, /* @__PURE__ */ import_react3.default.createElement("div", { className: "ce-line ce-subhead" }, /* @__PURE__ */ import_react3.default.createElement(Role, { row }), /* @__PURE__ */ import_react3.default.createElement("div", { className: "ce-role-title" }, /* @__PURE__ */ import_react3.default.createElement("h3", null, row.type, row.tool && " · " + row.tool), /* @__PURE__ */ import_react3.default.createElement("small", null, "#", row.seq, " · ", date(row.time), " · 约 ", num(row.tokens), " tokens")), /* @__PURE__ */ import_react3.default.createElement("span", { className: "ce-space" }), detail?.display && /* @__PURE__ */ import_react3.default.createElement(Btn, { title: "复制内容", "aria-label": "复制内容", icon: "copy", look: "ce-icon", onClick: copied })), /* @__PURE__ */ import_react3.default.createElement("div", { className: "ce-scroll ce-detail", key: row.seq }, row.versionId != null && /* @__PURE__ */ import_react3.default.createElement("div", { className: "ce-original" }, "原始聊天记录已保留", /* @__PURE__ */ import_react3.default.createElement(Btn, { look: "ce-link", disabled: busy, onClick: () => version(row.versionId) }, "查看修改记录")), row.kind === "omitted" ? /* @__PURE__ */ import_react3.default.createElement(Note, null, row.preview, "。") : !detail ? /* @__PURE__ */ import_react3.default.createElement("div", { className: "ce-empty" }, "正在读取正文…") : /* @__PURE__ */ import_react3.default.createElement("pre", null, detail.display || "没有可展示的文字。"), row.hasReasoning && /* @__PURE__ */ import_react3.default.createElement("small", null, "推理正文未展示，计量包含宿主保留的推理。"), !row.selectable && row.kind !== "omitted" && /* @__PURE__ */ import_react3.default.createElement(Note, null, row.unpaired ? "此工具调用未完整配对，不能合并或排除。" : "此内容由宿主管理，仅供查看。"), row.kind === "assistant" && !data.aiEditing && /* @__PURE__ */ import_react3.default.createElement(Note, { warn: true }, "当前运行时不支持助手正文投影，可改用摘要或创建分支。"), row.group && /* @__PURE__ */ import_react3.default.createElement("small", null, "本组含 ", row.group.length, " 条记录。合并或排除会自动包含调用和结果。")), /* @__PURE__ */ import_react3.default.createElement("div", { className: "ce-actions" }, row.editable && /* @__PURE__ */ import_react3.default.createElement(Btn, { icon: "edit", look: "ce-primary", disabled: busy || !detail, onClick: () => action("edit") }, "编辑正文"), row.kind === "tool" && row.chars > 128 && data.aiEditing && /* @__PURE__ */ import_react3.default.createElement(Btn, { icon: "prune", disabled: busy, onClick: () => action("prune") }, "精简"), row.selectable && /* @__PURE__ */ import_react3.default.createElement(Btn, { icon: "omitted", disabled: busy, onClick: () => action("exclude") }, "排除"), ["assistant", "user", "summary"].includes(row.kind) && /* @__PURE__ */ import_react3.default.createElement(Btn, { icon: "fork", disabled: busy, onClick: () => action("fork") }, "从这里分支")));
}
function HistoryDetail({ version, diff, busy, undo, branch }) {
  if (!version) return /* @__PURE__ */ import_react3.default.createElement("div", { className: "ce-empty" }, "修改后可以在这里查看差异或恢复内容。");
  return /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, /* @__PURE__ */ import_react3.default.createElement(Header, { title: version.title }, /* @__PURE__ */ import_react3.default.createElement("small", null, date(version.time))), /* @__PURE__ */ import_react3.default.createElement("div", { className: "ce-scroll" }, !diff ? "正在加载…" : /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, ["before", "after"].map((key, index) => /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, { key }, /* @__PURE__ */ import_react3.default.createElement("h4", null, index ? "修改后" : "修改前"), diff[key].map((item, i) => /* @__PURE__ */ import_react3.default.createElement("pre", { className: "ce-diff ce-" + key, key: i }, /* @__PURE__ */ import_react3.default.createElement("small", null, item.role), item.content || "无正文")))), /* @__PURE__ */ import_react3.default.createElement("small", null, "每条最多展示 6,000 字符。", diff.truncated && "仅展示前 30 条。"), !version.canUndo && /* @__PURE__ */ import_react3.default.createElement(Note, null, "这次修改涉及整段替换或已有后续变化。可新建分支回到此版本之前，当前会话保持不变。"))), /* @__PURE__ */ import_react3.default.createElement("div", { className: "ce-actions" }, version.canUndo && /* @__PURE__ */ import_react3.default.createElement(Btn, { icon: "history", look: "ce-primary", disabled: busy, onClick: undo }, version.superseded ? "恢复到修改前" : "撤销这次修改"), version.forkAt !== null && /* @__PURE__ */ import_react3.default.createElement(Btn, { icon: "fork", disabled: busy, onClick: branch }, "从修改前分支")));
}
function AutoPanel({ data, save, busy }) {
  const [limit, setLimit] = (0, import_react3.useState)(data.auto?.limit ?? 2e3);
  const [keep, setKeep] = (0, import_react3.useState)(data.auto?.keep ?? 3);
  return /* @__PURE__ */ import_react3.default.createElement("section", { className: "ce-auto-panel" }, /* @__PURE__ */ import_react3.default.createElement(Header, { title: "自动精简工具输出" }, /* @__PURE__ */ import_react3.default.createElement("span", { className: "ce-badge" }, data.auto ? "已开启" : "未开启")), /* @__PURE__ */ import_react3.default.createElement("div", { className: "ce-scroll" }, /* @__PURE__ */ import_react3.default.createElement("p", null, "每轮对话结束后，在本地缩短过长的工具结果。保留输出的开头和结尾，方便追溯命令与错误。"), /* @__PURE__ */ import_react3.default.createElement("div", { className: "ce-fields" }, /* @__PURE__ */ import_react3.default.createElement("label", null, "每条保留字符数", /* @__PURE__ */ import_react3.default.createElement("input", { type: "number", min: "128", max: "100000", value: limit, onChange: (e) => setLimit(e.target.value) })), /* @__PURE__ */ import_react3.default.createElement("label", null, "最近完整保留条数", /* @__PURE__ */ import_react3.default.createElement("input", { type: "number", min: "1", max: "50", value: keep, onChange: (e) => setKeep(e.target.value) }))), /* @__PURE__ */ import_react3.default.createElement(Note, null, "只处理开启后本会话新增的工具结果。不会调用模型，不会修改磁盘上的工作文件。精简后可在「版本记录」撤销。会话卸载或重启 DSH 后停止。")), /* @__PURE__ */ import_react3.default.createElement("div", { className: "ce-actions" }, /* @__PURE__ */ import_react3.default.createElement(Btn, { look: "ce-primary", disabled: busy || !data.aiEditing, onClick: () => save({ enabled: true, limit: Number(limit), keep: Number(keep) }) }, data.auto ? "从现在起使用新规则" : "开启自动精简"), data.auto && /* @__PURE__ */ import_react3.default.createElement(Btn, { disabled: busy, onClick: () => save({ enabled: false }) }, "关闭自动精简")));
}
function Preview({ preview, back, submit, busy, running, action }) {
  const values = preview.difference;
  return /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, /* @__PURE__ */ import_react3.default.createElement(Header, { title: "确认修改", back, busy }, /* @__PURE__ */ import_react3.default.createElement("small", null, "影响 ", preview.count, " 条")), /* @__PURE__ */ import_react3.default.createElement("div", { className: "ce-scroll" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "ce-delta" }, /* @__PURE__ */ import_react3.default.createElement("div", null, /* @__PURE__ */ import_react3.default.createElement("small", null, "修改前"), /* @__PURE__ */ import_react3.default.createElement("b", null, num(preview.before))), /* @__PURE__ */ import_react3.default.createElement(Icon, { name: "arrow", size: 18 }), /* @__PURE__ */ import_react3.default.createElement("div", null, /* @__PURE__ */ import_react3.default.createElement("small", null, "修改后"), /* @__PURE__ */ import_react3.default.createElement("b", null, num(preview.after))), /* @__PURE__ */ import_react3.default.createElement("span", null, values >= 0 ? "预计节省 " : "预计增加 ", num(Math.abs(values)), " tokens")), !!preview.added && /* @__PURE__ */ import_react3.default.createElement(Note, { warn: true }, "已自动包含 ", preview.added, " 条关联记录，确保工具调用和结果完整配对。"), !!preview.skipped && /* @__PURE__ */ import_react3.default.createElement(Note, null, "另有 ", preview.skipped, " 条未超过保留长度，将保持原样。"), preview.superseded && /* @__PURE__ */ import_react3.default.createElement(Note, { warn: true }, "所选版本之后还有修改。确认后会覆盖这些消息当前的正文，其他消息不变。"), /* @__PURE__ */ import_react3.default.createElement(Note, { warn: !preview.reversible }, preview.reversible ? "可在版本记录中撤销。" : "此操作只能通过新建分支回到修改前，不能原地撤销。", "修改会影响后续请求，可能降低前缀缓存命中率。原始记录仍保留，后续回复不会自动重写。"), !!preview.markers && /* @__PURE__ */ import_react3.default.createElement("small", null, "这部分原文不再发送，保留 ", preview.markers, " 个「[已省略]」标记。"), preview.projection && /* @__PURE__ */ import_react3.default.createElement(Note, null, "助手及工具正文修改需要本插件重放。停用后重启 DSH 将恢复原文。"), /* @__PURE__ */ import_react3.default.createElement("details", { className: "ce-audit", open: action === "exclude" }, /* @__PURE__ */ import_react3.default.createElement("summary", null, action === "exclude" ? "将排除的内容" : "查看修改前的内容", " · ", preview.count, " 条"), preview.sources.map((r) => /* @__PURE__ */ import_react3.default.createElement("pre", { key: r.seq, className: "ce-before ce-diff" }, /* @__PURE__ */ import_react3.default.createElement("small", null, "#", r.seq, " · ", r.role, " · ", num(r.tokens), " tokens"), r.preview || "无可展示的正文")), preview.count > 30 && /* @__PURE__ */ import_react3.default.createElement("small", null, "仅展示前 30 条，完整编号为 ", preview.seqs.map((i) => "#" + i).join(" · "))), action !== "exclude" && /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, /* @__PURE__ */ import_react3.default.createElement("h4", null, "应用后预览"), preview.results.map((r, i) => /* @__PURE__ */ import_react3.default.createElement("pre", { className: "ce-after ce-diff", key: i }, /* @__PURE__ */ import_react3.default.createElement("small", null, r.type), r.preview)), preview.count > 6 && action !== "summary" && /* @__PURE__ */ import_react3.default.createElement("small", null, "最多展示前 6 个结果。"))), /* @__PURE__ */ import_react3.default.createElement("div", { className: "ce-actions" }, /* @__PURE__ */ import_react3.default.createElement(Btn, { disabled: busy, onClick: back }, "返回检查"), /* @__PURE__ */ import_react3.default.createElement(Btn, { icon: "check", look: "ce-primary", disabled: busy || running, onClick: submit }, busy ? "正在保存…" : "确认应用")));
}

// ui/Editor.jsx
var tabs = [["current", "当前上下文", "layers"], ["history", "版本记录", "history"], ["auto", "自动精简", "auto"]];
var modes = {
  edit: "编辑正文",
  prune: "精简工具结果",
  summary: "合并为摘要",
  exclude: "排除内容",
  restore: "撤销修改",
  fork: "从这里分支",
  resend: "在新分支重新提问"
};
function Editor({ ctx, sessionId, messageId, close }) {
  const dialog = (0, import_react4.useRef)(null);
  const requests = (0, import_react4.useRef)(null);
  const anchor = (0, import_react4.useRef)();
  const [data, setData] = (0, import_react4.useState)();
  const [seq, setSeq] = (0, import_react4.useState)();
  const [reveal, setReveal] = (0, import_react4.useState)(0);
  const [detail, setDetail] = (0, import_react4.useState)();
  const [tab, setTab] = (0, import_react4.useState)("current");
  const [version, setVersion] = (0, import_react4.useState)();
  const [diff, setDiff] = (0, import_react4.useState)();
  const [checked, setChecked] = (0, import_react4.useState)(/* @__PURE__ */ new Set());
  const [job, setJob] = (0, import_react4.useState)(null);
  const [text, setText] = (0, import_react4.useState)("");
  const [limit, setLimit] = (0, import_react4.useState)(1e3);
  const [preview, setPreview] = (0, import_react4.useState)();
  const [review, setReview] = (0, import_react4.useState)();
  const [busy, setBusy] = (0, import_react4.useState)("");
  const [notice, setNotice] = (0, import_react4.useState)(null);
  const [discard, setDiscard] = (0, import_react4.useState)();
  const row = data?.rows.find((r) => r.seq === seq);
  const inform = (message, error = false) => setNotice({ message, error });
  const changing = ["edit", "summary", "resend"].includes(job?.action) && text !== (job.initial ?? "");
  const request = (endpoint, body, signal) => api(endpoint, { sessionId, revision: data?.revision, ...body }, signal);
  function protect(continuation) {
    if (busy) return;
    if (changing) setDiscard(() => continuation);
    else continuation();
  }
  function reset() {
    setJob(null);
    setPreview(null);
    setReview(null);
    setText("");
    setNotice(null);
    setDiscard(null);
  }
  async function run(label, callback) {
    if (requests.current) return;
    const controller = new AbortController();
    requests.current = controller;
    setBusy(label);
    setNotice(null);
    try {
      await callback(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) inform(error.message || "操作失败，请重试。", true);
    } finally {
      if (requests.current === controller) {
        requests.current = null;
        setBusy("");
      }
    }
  }
  async function load(signal, message, locate) {
    const result = await request("snapshot", {}, signal);
    if (signal.aborted) return;
    const target = locate && result.rows.find((r) => r.messageId === locate || r.previousIds.includes(locate));
    const keep = result.rows.find((r) => r.seq === seq);
    const latest = result.rows.find((r) => r.seq === result.history[0]?.targets.at(-1));
    const selected = target || message && latest || keep || result.rows.findLast((r) => r.kind === "user") || result.rows.at(-1);
    reset();
    setDetail(null);
    setData(result);
    setTab("current");
    setChecked(/* @__PURE__ */ new Set());
    anchor.current = void 0;
    setSeq(selected?.seq);
    setReveal((x) => x + 1);
    if (message) setNotice(message);
    else if (locate && !target) inform("原消息已被合并或不在当前上下文，可在版本记录中查找。");
  }
  const refresh = () => protect(() => run("刷新", (signal) => load(signal)));
  (0, import_react4.useEffect)(() => {
    const el = dialog.current;
    el.showModal();
    run("加载", (signal) => load(signal, null, messageId));
    return () => {
      requests.current?.abort();
      requests.current = null;
      el.close();
    };
  }, []);
  (0, import_react4.useEffect)(() => {
    if (!row || tab !== "current") return;
    const controller = new AbortController();
    setDetail(null);
    request("detail", { seq }, controller.signal).then((x) => {
      if (!controller.signal.aborted) setDetail(x);
    }).catch((err) => {
      if (!controller.signal.aborted) inform(err.message, true);
    });
    return () => controller.abort();
  }, [seq, data, tab]);
  (0, import_react4.useEffect)(() => {
    if (!version || tab !== "history") return;
    const controller = new AbortController();
    setDiff(null);
    request("version", { version: version.id }, controller.signal).then((x) => {
      if (!controller.signal.aborted) setDiff(x);
    }).catch((err) => {
      if (!controller.signal.aborted) inform(err.message, true);
    });
    return () => controller.abort();
  }, [version, tab, data]);
  function changeTab(next, v) {
    protect(() => {
      reset();
      setTab(next);
      if (next === "history") setVersion(v ?? data.history[0]);
    });
  }
  function choose(item, range) {
    protect(() => {
      reset();
      const next = new Set(checked);
      if (range && anchor.current != null) {
        const [a, b] = [anchor.current, item.index].sort((x, y) => x - y);
        for (const r of data.rows.slice(a, b + 1)) if (r.selectable) next.add(r.seq);
      } else if (next.has(item.seq)) next.delete(item.seq);
      else next.add(item.seq);
      anchor.current = item.index;
      setChecked(next);
    });
  }
  function begin(action, ids = [seq], params = {}) {
    protect(() => {
      reset();
      const initial = action === "edit" ? detail?.text ?? "" : "";
      const next = { action, seqs: ids, initial, ...params };
      setJob(next);
      setText(initial);
      if (action === "prune") {
        const max = Math.max(...data.rows.filter((r) => ids.includes(r.seq)).map((r) => r.chars));
        setLimit(Math.min(1e3, Math.max(128, Math.floor(max / 2))));
      }
      if (action === "restore" || action === "exclude") showPreview(next);
    });
  }
  function payload(op = job) {
    return { action: op.action, seqs: op.seqs, version: op.version, text, limit: Number(limit) };
  }
  function showPreview(op = job) {
    run("计算", async (signal) => setPreview(await request("preview", payload(op), signal)));
  }
  function applyChange() {
    run("保存", async (signal) => {
      const outcome = await request("apply", payload(), signal);
      reset();
      const msg = outcome.warning ? { message: outcome.warning, error: true } : { message: "修改已生效。下一次请求将使用更新后的上下文。" };
      try {
        await load(signal, msg);
      } catch {
        inform("修改已提交，无法重新加载，请刷新查看结果。", true);
      }
    });
  }
  function doFork() {
    run("分支", async () => {
      await fork(ctx, sessionId, job.at ?? row.forkAt - (job.action === "resend" ? 1 : 0), job.action === "resend" ? text : null);
      close();
    });
  }
  function saveAuto(rule) {
    run("设置", async (signal) => {
      const saved = await request("auto", rule, signal);
      setData({ ...data, auto: saved.auto });
      inform(saved.auto ? "自动精简已开启。" : "已关闭自动精简。");
    });
  }
  function workspace() {
    const back = () => protect(reset);
    if (preview) return /* @__PURE__ */ import_react4.default.createElement(
      Preview,
      {
        preview,
        action: job.action,
        busy: !!busy,
        running: data.running,
        submit: applyChange,
        back: () => {
          setPreview(null);
          if (["exclude", "restore"].includes(job.action)) reset();
        }
      }
    );
    if (!job && tab === "history") return /* @__PURE__ */ import_react4.default.createElement(
      HistoryDetail,
      {
        version,
        diff,
        busy: !!busy,
        undo: () => begin("restore", [], { version: version.id }),
        branch: () => begin("fork", [], { at: version.forkAt })
      }
    );
    if (!job) return /* @__PURE__ */ import_react4.default.createElement(
      Detail,
      {
        row,
        detail: detail?.seq === seq ? detail : null,
        busy: !!busy,
        data,
        action: (a2) => begin(a2),
        inform,
        version: (id) => changeTab("history", data.history.find((v) => v.id === id))
      }
    );
    const a = job.action;
    const summary = a === "summary";
    const branch = ["fork", "resend"].includes(a);
    if (review) return /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, /* @__PURE__ */ import_react4.default.createElement(Header, { title: "生成 AI 摘要", back: () => setReview(null), busy: !!busy }), /* @__PURE__ */ import_react4.default.createElement("div", { className: "ce-scroll" }, /* @__PURE__ */ import_react4.default.createElement("h4", null, "发送给 ", review.provider, " / ", review.model), /* @__PURE__ */ import_react4.default.createElement("p", null, "共 ", review.count, " 条，约 ", num(review.tokens), " 输入 tokens，最多请求 2,048 输出 tokens。"), /* @__PURE__ */ import_react4.default.createElement(Note, { warn: true }, "会发送所列消息的文字、工具参数和结果，可能包含敏感信息并产生费用。请确认已包含的关联调用。不会上传附件或推理正文。"), /* @__PURE__ */ import_react4.default.createElement("p", null, "生成结果先填入编辑框，", text ? "将覆盖当前草稿，" : "", "确认应用后才会改变会话。"), /* @__PURE__ */ import_react4.default.createElement("details", { className: "ce-audit" }, /* @__PURE__ */ import_react4.default.createElement("summary", null, "核对发给模型的原文 · ", num(review.chars), " 字符"), review.contents.map((item, i) => /* @__PURE__ */ import_react4.default.createElement("pre", { className: "ce-diff", key: i }, /* @__PURE__ */ import_react4.default.createElement("small", null, "#", review.seqs[i], " · ", item.tool ?? item.role), item.text)))), /* @__PURE__ */ import_react4.default.createElement("div", { className: "ce-actions" }, busy ? /* @__PURE__ */ import_react4.default.createElement(Btn, { onClick: () => {
      requests.current?.abort();
      setReview(null);
      inform("已请求停止，已发生的调用仍可能计费。");
    } }, "停止生成") : /* @__PURE__ */ import_react4.default.createElement(Btn, { onClick: () => setReview(null) }, "取消"), /* @__PURE__ */ import_react4.default.createElement(Btn, { icon: "assistant", look: "ce-primary", disabled: !!busy, onClick: () => run("生成", async (signal) => {
      const result = await request("summarize", { seqs: job.seqs, approved: review.digest }, signal);
      if (signal.aborted) return;
      setText(result.text);
      setReview(null);
      inform(result.capped ? "摘要达到输出上限，请检查内容是否完整。" : "摘要草稿已生成，请核对后再应用。", result.capped);
    }) }, busy ? "生成中…" : "确认发送并生成")));
    return /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, /* @__PURE__ */ import_react4.default.createElement(Header, { title: modes[a], back, busy: !!busy }), /* @__PURE__ */ import_react4.default.createElement("div", { className: "ce-scroll ce-form" }, branch ? /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, /* @__PURE__ */ import_react4.default.createElement(Note, null, "创建独立会话并保留原会话。分支从当时的历史记录开始，之后的修改不会带入，工作区文件也不会回滚。"), a === "resend" ? /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, /* @__PURE__ */ import_react4.default.createElement("p", null, "从原提问前分支，发送下面的内容并生成新回答。将使用分支会话的模型，可能产生费用或执行工具。"), /* @__PURE__ */ import_react4.default.createElement("pre", { className: "ce-diff" }, text)) : /* @__PURE__ */ import_react4.default.createElement("p", null, job.at != null ? "将恢复到这次修改之前。" : "将包含所选消息当时的原始版本。", "创建后会自动打开分支，不会向模型发送请求。")) : a === "prune" ? /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, /* @__PURE__ */ import_react4.default.createElement("p", null, "精简 ", job.seqs.length, " 条工具结果，保留每条的开头和结尾，不改变调用关系。低于设定长度的文字将跳过。"), /* @__PURE__ */ import_react4.default.createElement("label", null, "每条保留字符数", /* @__PURE__ */ import_react4.default.createElement(
      "input",
      {
        type: "number",
        min: "128",
        max: "100000",
        value: limit,
        onChange: (e) => setLimit(e.target.value)
      }
    )), /* @__PURE__ */ import_react4.default.createElement("div", { className: "ce-line" }, [500, 1e3, 2e3, 4e3].map((n) => /* @__PURE__ */ import_react4.default.createElement(Btn, { key: n, look: Number(limit) === n ? "ce-soft" : "", onClick: () => setLimit(n) }, num(n))))) : a === "edit" || summary ? /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, summary ? /* @__PURE__ */ import_react4.default.createElement(Note, null, "将选中的 ", job.seqs.length, " 条消息及关联调用合为一条用户角色摘要。系统与环境内容自动跳过。可以手写，也可以让模型起草。") : row.kind === "assistant" ? /* @__PURE__ */ import_react4.default.createElement(Note, null, "保留助手角色和工具调用，去掉旧推理与重放签名。原始回复仍在聊天记录里。") : /* @__PURE__ */ import_react4.default.createElement("small", null, "只修改文字，保留关联附件。已生成的回答不会变化。"), /* @__PURE__ */ import_react4.default.createElement(
      "textarea",
      {
        "aria-label": summary ? "摘要正文" : "修改正文",
        value: text,
        maxLength: 524288,
        placeholder: summary ? "写下后续对话需要保留的事实、约束和待办…" : "输入新的正文",
        onChange: (e) => setText(e.target.value)
      }
    ), /* @__PURE__ */ import_react4.default.createElement("small", null, num(text.length), " 个字符")) : /* @__PURE__ */ import_react4.default.createElement("p", null, busy ? "正在计算修改范围…" : "请返回检查选择，或刷新上下文。")), /* @__PURE__ */ import_react4.default.createElement("div", { className: "ce-actions" }, branch ? /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, /* @__PURE__ */ import_react4.default.createElement(Btn, { disabled: !!busy, onClick: () => a === "resend" ? setJob({ ...job, action: "edit" }) : back() }, "返回"), /* @__PURE__ */ import_react4.default.createElement(Btn, { icon: "fork", look: "ce-primary", disabled: !!busy || data.running, onClick: doFork }, a === "resend" ? "创建分支并发送" : "创建并打开分支")) : (a === "edit" || summary || a === "prune") && /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, summary && /* @__PURE__ */ import_react4.default.createElement(
      Btn,
      {
        icon: "assistant",
        disabled: !!busy || !data.model || data.running,
        onClick: () => run("审核", async (signal) => setReview(await request("review", { seqs: job.seqs }, signal)))
      },
      "AI 起草"
    ), a === "edit" && row.canResend && /* @__PURE__ */ import_react4.default.createElement(Btn, { icon: "fork", disabled: !!busy || !text.trim(), onClick: () => setJob({ ...job, action: "resend" }) }, "分支重问"), /* @__PURE__ */ import_react4.default.createElement(
      Btn,
      {
        look: "ce-primary",
        disabled: !!busy || data.running || a !== "prune" && (!text.trim() || text === job.initial),
        onClick: () => showPreview()
      },
      "预览修改"
    ))));
  }
  return /* @__PURE__ */ import_react4.default.createElement(
    "dialog",
    {
      className: "ce-modal",
      ref: dialog,
      "aria-label": "上下文编辑器",
      onCancel: (e) => {
        e.preventDefault();
        if (discard) setDiscard(null);
        else protect(close);
      },
      onKeyDown: (e) => e.stopPropagation(),
      onClick: (e) => e.stopPropagation(),
      onPointerDown: (e) => e.stopPropagation()
    },
    /* @__PURE__ */ import_react4.default.createElement("div", { className: "ce-app" }, /* @__PURE__ */ import_react4.default.createElement("div", { className: "ce-shell", inert: discard ? true : void 0 }, /* @__PURE__ */ import_react4.default.createElement("header", { className: "ce-head" }, /* @__PURE__ */ import_react4.default.createElement("span", { className: "ce-logo" }, /* @__PURE__ */ import_react4.default.createElement(Icon, { name: "layers", size: 23 })), /* @__PURE__ */ import_react4.default.createElement("div", null, /* @__PURE__ */ import_react4.default.createElement("h2", null, "上下文编辑器"), /* @__PURE__ */ import_react4.default.createElement("small", null, data?.model?.model || "当前会话")), /* @__PURE__ */ import_react4.default.createElement("span", { className: "ce-space" }), /* @__PURE__ */ import_react4.default.createElement("small", { className: "ce-head-hint" }, "仅影响后续请求，原始聊天记录保留"), /* @__PURE__ */ import_react4.default.createElement(Btn, { title: "刷新上下文", "aria-label": "刷新上下文", icon: "refresh", look: "ce-icon", disabled: !!busy, onClick: refresh }), /* @__PURE__ */ import_react4.default.createElement(Btn, { title: "关闭", "aria-label": "关闭", icon: "close", look: "ce-icon", disabled: !!busy, onClick: () => protect(close) })), data && /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, /* @__PURE__ */ import_react4.default.createElement(Meter, { data }), /* @__PURE__ */ import_react4.default.createElement("nav", { className: "ce-line" }, tabs.map(([id, title, icon]) => /* @__PURE__ */ import_react4.default.createElement(
      "button",
      {
        key: id,
        type: "button",
        disabled: !!busy,
        "aria-pressed": tab === id,
        onClick: () => changeTab(id)
      },
      /* @__PURE__ */ import_react4.default.createElement(Icon, { name: icon }),
      title,
      id === "auto" && data.auto && /* @__PURE__ */ import_react4.default.createElement("i", null)
    )))), notice && /* @__PURE__ */ import_react4.default.createElement("div", { className: "ce-alert" + (notice.error ? " ce-error" : ""), role: notice.error ? "alert" : "status" }, /* @__PURE__ */ import_react4.default.createElement(Icon, { name: notice.error ? "info" : "check" }), /* @__PURE__ */ import_react4.default.createElement("span", null, notice.message), /* @__PURE__ */ import_react4.default.createElement(Btn, { icon: "close", look: "ce-icon", "aria-label": "收起提示", onClick: () => setNotice(null) })), data?.running && /* @__PURE__ */ import_react4.default.createElement("div", { className: "ce-alert" }, "会话运行中，暂时仅可查看。结束后请刷新。"), data && !data.aiEditing && /* @__PURE__ */ import_react4.default.createElement("div", { className: "ce-alert" }, "当前宿主未加载消息投影，助手和工具正文只读。请检查 DSH 版本并重启。"), !data ? /* @__PURE__ */ import_react4.default.createElement("div", { className: "ce-empty" }, busy ? "正在读取上下文…" : /* @__PURE__ */ import_react4.default.createElement(Btn, { onClick: refresh }, "重新加载")) : tab === "auto" ? /* @__PURE__ */ import_react4.default.createElement(AutoPanel, { data, busy: !!busy, save: saveAuto }) : /* @__PURE__ */ import_react4.default.createElement("div", { className: "ce-split" }, tab === "history" ? /* @__PURE__ */ import_react4.default.createElement(History, { data, current: version?.id, open: (v) => changeTab("history", v), busy: !!busy }) : /* @__PURE__ */ import_react4.default.createElement(
      Browser,
      {
        data,
        current: seq,
        reveal,
        checked,
        choose,
        busy: !!busy,
        clear: () => protect(() => {
          reset();
          setChecked(/* @__PURE__ */ new Set());
        }),
        focus: (id) => protect(() => {
          reset();
          setSeq(id);
        }),
        action: (a) => begin(a, [...checked]),
        selectTools: () => protect(() => {
          reset();
          const large = data.rows.filter((r) => r.kind === "tool" && r.chars > 1e3 && r.selectable);
          setChecked(new Set(large.map((r) => r.seq)));
          setSeq(large[0].seq);
          setReveal((x) => x + 1);
        })
      }
    ), /* @__PURE__ */ import_react4.default.createElement("section", { className: "ce-pane", "aria-label": "操作与预览" }, workspace()))), discard && /* @__PURE__ */ import_react4.default.createElement("div", { className: "ce-shade" }, /* @__PURE__ */ import_react4.default.createElement("div", { role: "alertdialog", "aria-label": "放弃编辑" }, /* @__PURE__ */ import_react4.default.createElement("h3", null, "放弃未保存的文字？"), /* @__PURE__ */ import_react4.default.createElement("p", null, "离开后，这次输入的内容将丢失。"), /* @__PURE__ */ import_react4.default.createElement("div", { className: "ce-line" }, /* @__PURE__ */ import_react4.default.createElement(Btn, { look: "ce-primary", autoFocus: true, onClick: () => setDiscard(null) }, "继续编辑"), /* @__PURE__ */ import_react4.default.createElement(Btn, { onClick: () => {
      setDiscard(null);
      discard();
    } }, "放弃修改")))))
  );
}

// ui/editor.css
var editor_default = '.ce-launch {\n  background: transparent; color: var(--dsw-alias-label-secondary,#657182); border: 0; border-radius: 8px;\n  display: inline-flex; align-items: center; justify-content: center; gap: 5px; padding: 3px 6px; height: 26px;\n  font: inherit; font-size: 12px; cursor: pointer; white-space: nowrap; flex-shrink: 0; line-height: 1.3;\n}\n.ce-launch.ce-inline { width: 26px; padding: 4px; }\n.ce-launch:hover { color: var(--dsw-alias-label-primary,#145e5b); background: var(--dsw-alias-bg-layer-2,#e2efed); }\ndialog.ce-modal {\n  --base: var(--dsw-alias-bg-layer-1,#fff); --ink: var(--dsw-alias-label-primary,#192430);\n  --muted: var(--dsw-alias-label-secondary,#566576);\n  --line: color-mix(in srgb,var(--ink) 12%,var(--base)); --shade: color-mix(in srgb,var(--ink) 3%,var(--base));\n  --accent: #08766c; --fade: color-mix(in srgb,var(--accent) 9%,var(--base));\n  --blue: #3b64bb; --purple: #87529f; --orange: #995816; --red: #bc3832;\n  box-sizing: border-box; position: fixed; inset: 0; padding: 0; margin: auto; border: 1px solid var(--line);\n  border-radius: 20px; color: var(--ink); background: var(--base); width: min(1050px,96vw); height: min(800px,92dvh);\n  max-width: 96vw; max-height: 94dvh; box-shadow: 0 20px 80px #04112935,0 3px 16px #22273512; overflow: hidden;\n  -webkit-app-region: no-drag; font: 14px/1.55 system-ui,"Microsoft YaHei UI",sans-serif; text-align: left;\n}\n.ce-modal::backdrop { background: #0c162a66; backdrop-filter: blur(3px); }\n@media (prefers-color-scheme:dark) {\n  dialog.ce-modal { --base: var(--dsw-alias-bg-layer-1,#1f242b); --ink: var(--dsw-alias-label-primary,#eaeff1);\n    --muted: var(--dsw-alias-label-secondary,#a6b3bd); --accent: #68d4c2; --blue:#91b4fc; --orange:#edb87b; --purple:#ce9af3; --red:#ff9d91; }\n}\n:is([data-theme=dark],.dark) dialog.ce-modal { --accent:#68d4c2; --blue:#91b4fc; --orange:#edb87b; --purple:#ce9af3; --red:#ff9d91; }\n.ce-modal *, .ce-modal *::before,.ce-modal *::after { box-sizing: border-box; min-width: 0; }\n.ce-modal :is(h2,h3,h4,p,pre,button,input,select,textarea) { margin: 0; padding: 0; }\n.ce-modal :is(button,input,select,textarea) { color: inherit; font: inherit; border: 0; background: transparent; }\n.ce-modal button,.ce-modal select,.ce-modal input[type=checkbox] { cursor: pointer; }\n.ce-modal button:disabled { opacity: .46; cursor: default; }\n.ce-modal :is(button,input,select,textarea):focus-visible,.ce-launch:focus-visible { outline: 2px solid var(--accent,#08766c); outline-offset: -2px; }\n.ce-modal .ce-row button:focus-visible { outline-offset: 0; border-radius: 8px; }\n.ce-modal button { display: inline-flex; align-items: center; justify-content: center; text-align: center; gap: 6px; }\n.ce-modal svg { flex: 0 0 auto; }\n.ce-modal h2,.ce-modal h3,.ce-modal h4,.ce-modal b { font-weight: 640; color: var(--ink); }\n.ce-modal h2 { font-size: 19px; line-height: 1.36; letter-spacing: -.4px; }\n.ce-modal h3 { font-size: 16px; line-height: 1.45; }\n.ce-modal h4 { font-size: 14px; }\n.ce-modal small { font-size: 12px; color: var(--muted); line-height: 1.55; }\n.ce-modal pre { font-family: inherit; font-size: 14px; line-height: 1.84; overflow-wrap: anywhere; white-space: pre-wrap; word-break: break-word; user-select: text; }\n.ce-modal .ce-app { display:flex; flex-direction:column; height: 100%; position: relative; isolation:isolate; }\n.ce-modal .ce-shell { display:flex; flex-direction:column; height:100%; min-height:0; }\n.ce-modal .ce-audit { border:1px solid var(--line); border-radius:10px; padding:10px 13px; }\n.ce-modal .ce-audit summary { font-weight:550; font-size:13px; color:var(--accent); cursor:pointer; }\n.ce-modal .ce-audit pre { margin-top:10px; }\n.ce-line,.ce-head,.ce-subhead,.ce-actions,.ce-original,.ce-usage,.ce-alert,.ce-delta { display: flex; align-items: center; gap: 10px; }\n.ce-space { flex: 1; }\n.ce-modal .ce-btn { background: var(--base); color: var(--ink); border: 1px solid var(--line); border-radius: 9px;\n  padding: 7px 13px; line-height: 1.4; font-size: 13px; font-weight: 540; min-height: 34px; transition: background .15s,border-color .15s; }\n.ce-modal .ce-btn:is(:hover,:focus-visible):not(:disabled) { background: var(--shade); border-color: color-mix(in srgb,var(--ink) 22%,var(--base)); }\n.ce-modal .ce-btn.ce-primary { color: #fff; background: #08766c; border-color: #08766c; }\n.ce-modal .ce-btn.ce-primary:hover:not(:disabled) { background: #065e57; border-color: #065e57; }\n.ce-modal .ce-btn.ce-soft { color: var(--accent); background: var(--fade); border-color: var(--accent); }\n.ce-modal .ce-btn.ce-icon { border-color: transparent; background: transparent; color: var(--muted); min-height: 30px; width: 30px; height: 30px; padding: 0; }\n.ce-modal .ce-btn.ce-link { color: var(--accent); border-color: transparent; background: transparent; padding: 2px 3px; min-height: 24px; font-size: 12px; }\n.ce-head { padding: 20px 25px 12px; gap: 8px; }\n.ce-head small,.ce-role-title h3 { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: block; }\n.ce-logo,.ce-avatar { display: inline-flex; justify-content: center; align-items:center; border-radius: 10px; flex: none; }\n.ce-logo { background: #08766c; color: white; width: 40px; height: 40px; margin-right: 4px; border-radius: 12px; }\n.ce-meter { margin: 0 25px 5px; color: var(--muted); font-variant-numeric: tabular-nums; font-size: 12px; }\n.ce-usage { justify-content: space-between; font-size: 13px; }\n.ce-usage strong { color:var(--ink); font-size: 21px; font-weight: 650; letter-spacing: -.4px; }\n.ce-hot { color: var(--orange); }\n.ce-track { display:flex; height: 7px; margin: 7px 0 10px; border-radius: 6px; overflow: hidden; background: var(--line); }\n.ce-fill { min-width: 0; }\n.ce-color-user { background:#5683db; }\n.ce-color-assistant { background:#10a08b; }\n.ce-color-tool { background:#e3a040; }\n.ce-color-other { background:#8995a7; }\n.ce-color-summary { background:#aa77ca; }\n.ce-legend { display: flex; gap: 4px 20px; align-items: center; flex-wrap: wrap; }\n.ce-legend span { display: flex; gap: 6px; align-items: center; white-space:nowrap; }\n.ce-legend i, .ce-modal nav i { display: inline-block; width: 7px; height: 7px; border-radius: 50%; }\n.ce-modal nav { padding: 4px 25px 0; border-bottom: 1px solid var(--line); gap: 27px; }\n.ce-modal nav button { color:var(--muted); padding: 12px 0 11px; border-bottom: 2px solid transparent; font-size: 13px; }\n.ce-modal nav button[aria-pressed=true] { color:var(--accent); border-color:var(--accent); font-weight: 650; }\n.ce-modal nav i { background: var(--accent); }\n.ce-split { min-height: 0; display:grid; grid-template-columns: minmax(320px,41%) minmax(0,1fr); grid-template-rows: minmax(0,1fr); flex: 1; }\n.ce-browser,.ce-pane,.ce-auto-panel { display: flex; flex-direction: column; min-height: 0; }\n.ce-browser { border-right: 1px solid var(--line); background: var(--shade); }\n.ce-filters { display:flex; align-items: center; padding: 17px 17px 4px; gap: 8px; }\n.ce-modal .ce-search,.ce-modal .ce-filters select,.ce-modal input[type=number],.ce-modal textarea {\n  border: 1px solid var(--line); background:var(--base); border-radius: 9px; padding: 8px 10px; font-size: 13px; }\n.ce-modal .ce-search { flex: 1; display:flex; align-items:center; gap: 8px; color:var(--muted); }\n.ce-modal .ce-search:focus-within { border-color:var(--accent); }\n.ce-modal .ce-search input { outline: 0; width:100%; color:var(--ink); }\n.ce-modal .ce-filters select,.ce-modal .ce-search { height: 37px; }\n.ce-modal select option { background: var(--base); color: var(--ink); }\n.ce-modal .ce-list-head { color:var(--muted); display:flex; align-items:center; padding: 6px 20px; font-size:12px; min-height: 38px; }\n.ce-list,.ce-scroll { overflow:auto; flex:1; min-height:0; scrollbar-width: thin; scrollbar-color: var(--line) transparent; overscroll-behavior:contain; }\n.ce-list { padding: 0 10px 12px; }\n.ce-row,.ce-modal button.ce-version { display:flex; align-items:center; gap:9px; border:1px solid transparent; border-radius: 11px; padding: 0 10px; margin: 2px 0; width:100%; }\n.ce-row:hover,.ce-modal button.ce-version:hover { background: var(--base); }\n.ce-row.is-checked { background: var(--fade); }\n.ce-row.is-current,.ce-modal button.ce-version.is-current { background: var(--fade); border-color:color-mix(in srgb,var(--accent) 40%,var(--base)); }\n.ce-row input[type=checkbox], .ce-locked { flex:none; width:15px; height:15px; accent-color:var(--accent); display:flex; color:var(--muted); }\n.ce-modal .ce-row button { flex:1; text-align:left; gap:10px; padding:10px 0; background:none; }\n.ce-modal .ce-row-body { flex: 1; display:grid; gap: 3px; font-size:13px; }\n.ce-row-body .ce-line { gap:6px; }\n.ce-row-body b,.ce-snippet { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }\n.ce-row-body small { font-variant-numeric: tabular-nums; flex:none; }\n.ce-snippet { color:var(--muted); font-size:12px; }\n.ce-avatar { width:31px; height:31px; color:var(--muted); background:color-mix(in srgb,currentColor 10%,var(--base)); }\n.ce-avatar.ce-user { color:var(--blue); }\n.ce-avatar.ce-assistant { color:var(--accent); }\n.ce-avatar.ce-tool { color:var(--orange); }\n.ce-avatar.ce-summary { color:var(--purple); }\n.ce-badge { background:var(--fade); color:var(--accent); padding:1px 5px; border-radius:6px; font-size:11px; font-style:normal; white-space:nowrap; }\n.ce-pages { justify-content:center; padding:4px; color:var(--muted); font-size:12px; }\n.ce-batch { padding:13px 18px; border-top:1px solid var(--line); color:var(--muted); font-size:12px; display:grid; gap:8px; }\n.ce-batch .ce-line { gap:6px; flex-wrap:wrap; }\n.ce-batch .ce-btn { padding:6px 9px; }\n.ce-modal button.ce-version { text-align:left; padding:13px 11px; font-size:13px; }\n.ce-version span { display:grid; gap:4px; }\n.ce-subhead { padding:18px 22px; min-height:68px; border-bottom:1px solid var(--line); }\n.ce-scroll { padding:20px 24px; display:flex; flex-direction:column; gap:14px; overflow-wrap:anywhere; }\n.ce-scroll > * { flex-shrink:0; }\n.ce-original { color:var(--accent); justify-content:space-between; border-radius:9px; background:var(--fade); padding:7px 10px; font-size:12px; }\n.ce-actions { padding:15px 22px; gap:8px; border-top:1px solid var(--line); flex-wrap:wrap; justify-content:flex-end; }\n.ce-empty { padding:36px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px; text-align:center; color:var(--muted); flex:1; font-size:13px; }\n.ce-modal .ce-alert { flex:none; background:var(--fade); color:var(--accent); font-size:13px; padding:7px 23px; }\n.ce-alert span { flex:1; }\n.ce-modal .ce-error { color:var(--red); background:color-mix(in srgb,var(--red) 8%,var(--base)); }\n.ce-note { background:var(--fade); color:var(--accent); border-radius:9px; padding:11px 13px; font-size:13px; display:flex; gap:7px; align-items:flex-start; }\n.ce-note svg { margin-top:2px; }\n.ce-note.ce-warn { color:var(--orange); background:color-mix(in srgb,var(--orange) 8%,var(--base)); }\n.ce-delta { justify-content:space-between; background:var(--shade); border-radius:11px; padding:14px; flex-wrap:wrap; }\n.ce-delta div { display:grid; gap:2px; }\n.ce-delta b { font-size:19px; }\n.ce-delta span { color:var(--accent); font-weight:550; font-size:13px; }\n.ce-modal .ce-diff { padding:13px; font-size:13px; line-height:1.7; border-radius:9px; background:var(--shade); }\n.ce-modal .ce-before { background:color-mix(in srgb,var(--orange) 7%,var(--base)); }\n.ce-modal .ce-after { background:var(--fade); }\n.ce-diff small { display:block; margin-bottom:6px; }\n.ce-modal textarea { flex:1; min-height:145px; resize:vertical; padding:13px; font:inherit; line-height:1.8; width:100%; user-select:text; }\n.ce-modal .ce-form label,.ce-fields label { display:grid; gap:7px; font-size:13px; font-weight:550; }\n.ce-fields { display:grid; gap:15px; grid-template-columns: repeat(2,1fr); margin:12px 0; }\n.ce-auto-panel { width:min(620px,100%); margin:0 auto; flex:1; }\n.ce-shade { position:absolute; inset:0; background:#08182755; display:grid; place-items:center; z-index:1; }\n.ce-shade > div { background:var(--base); box-shadow:0 8px 38px #1112; border-radius:15px; padding:25px; display:grid; gap:16px; }\n.ce-shade .ce-line { justify-content:flex-end; }\n@media (max-width:780px) {\n  .ce-head .ce-head-hint { display:none; }\n  .ce-split { grid-template-columns: minmax(270px,43%) minmax(0,1fr); }\n  .ce-modal .ce-btn { padding:6px 8px; font-size:12px; }\n  .ce-row,.ce-modal .ce-row button { gap:6px; }\n  .ce-row .ce-avatar { display:none; }\n  .ce-subhead,.ce-scroll,.ce-actions { padding:12px 14px; }\n  .ce-actions { gap:6px; }\n  .ce-modal .ce-search { padding:5px 6px; }\n}\n@media (max-width:640px) {\n  dialog.ce-modal { width:100vw; max-width:100vw; height:100dvh; max-height:100dvh; border-radius:0; }\n  .ce-head { padding:10px 14px 4px; }\n  .ce-head h2 { font-size:16px; }\n  .ce-meter { margin:0 15px; }\n  .ce-logo { width:34px; height:34px; }\n  .ce-usage strong { font-size:17px; }\n  .ce-legend,.ce-batch > span,.ce-modal nav svg { display:none; }\n  .ce-modal nav { padding:0 14px; gap:20px; }\n  .ce-modal nav button { padding:5px 0 8px; }\n  .ce-split { grid-template-rows:minmax(0,39%) minmax(0,61%); grid-template-columns:minmax(0,1fr); }\n  .ce-browser { border-right:none; border-bottom:1px solid var(--line); }\n  .ce-filters { padding:7px 12px 0; }\n  .ce-modal .ce-list-head { padding:2px 14px; min-height:29px; }\n  .ce-list { padding:0 6px 4px; }\n  .ce-modal .ce-row button { padding:4px 0; }\n  .ce-batch { display:flex; justify-content:space-between; padding:5px 9px; }\n  .ce-batch:not(:has(b)) { display:none; }\n  .ce-batch .ce-line span,.ce-batch .ce-line svg { display:none; }\n  .ce-subhead { min-height:46px; padding:7px 13px; }\n  .ce-actions { padding:9px; justify-content:flex-start; }\n  .ce-pane h3 { font-size:14px; }\n  .ce-launch span { display:none; }\n}\n@media (max-height:620px) {\n  .ce-legend,.ce-track,.ce-logo,.ce-head small { display:none; }\n  .ce-head { padding:7px 15px 2px; }\n  .ce-usage strong { font-size:16px; }\n  .ce-modal nav button { padding:3px 0 6px; }\n  .ce-subhead,.ce-actions { min-height:43px; padding:7px 12px; }\n}\n';

// ui/plugin.jsx
var name = "dsh-context-editor";
function Launch({ sessionId, messageId, inline, ctx }) {
  const [open, setOpen] = import_react5.default.useState(false);
  const title = inline ? "在上下文中查看和编辑" : "打开上下文编辑器";
  return /* @__PURE__ */ import_react5.default.createElement(import_react5.default.Fragment, null, /* @__PURE__ */ import_react5.default.createElement(
    "button",
    {
      type: "button",
      "aria-label": title,
      title,
      className: "ce-launch" + (inline ? " ce-inline" : ""),
      onClick: (e) => {
        e.stopPropagation();
        setOpen(true);
      }
    },
    /* @__PURE__ */ import_react5.default.createElement(Icon, { name: inline ? "edit" : "layers", size: inline ? 15 : 16 }),
    !inline && /* @__PURE__ */ import_react5.default.createElement("span", null, "上下文")
  ), open && (0, import_react_dom.createPortal)(/* @__PURE__ */ import_react5.default.createElement(
    Editor,
    {
      key: sessionId,
      ctx,
      sessionId,
      messageId,
      close: () => setOpen(false)
    }
  ), document.body));
}
function apply(ctx) {
  ctx.effect(() => {
    const style = document.createElement("style");
    style.textContent = editor_default;
    document.head.append(style);
    return () => style.remove();
  });
  for (const slot of ["conversation.composer.dock", "conversation.chat.user-actions", "conversation.chat.assistant-actions"]) {
    const inline = !slot.endsWith(".dock");
    ctx.slots.inject(slot, () => ctx.slots.register(
      { name: slot, id: name, order: inline ? 40 : 2, label: "上下文编辑器" },
      (props) => /* @__PURE__ */ import_react5.default.createElement(Launch, { ...props, inline, ctx })
    ));
  }
}
var plugin_default = { name, inject: ["slots"], apply };
return module.exports.default; } });
