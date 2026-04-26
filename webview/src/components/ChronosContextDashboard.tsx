import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookText,
  CheckCircle2,
  Clock3,
  Code2,
  Copy,
  Database,
  ExternalLink,
  Layers3,
  Play,
  Search,
  ShieldAlert,
  ShieldCheck,
  Table2,
  TestTube2,
  Users,
  XCircle,
  Zap,
} from "lucide-react";
import { ChronosLineageGraph } from "./ChronosLineageGraph";
import { ContextColumn, ContextQualitySummary, DashboardViewMode, TableContextPayload } from "../types";

interface ChronosContextDashboardProps {
  context?: TableContextPayload;
}

interface ToneTokens {
  borderColor: string;
  backgroundColor: string;
  foregroundColor: string;
}

function isWarningTag(tag: string): boolean {
  const normalized = tag.trim().toLowerCase();
  return normalized === "pii" || normalized === "deprecated";
}

function normalizeText(value: string | null | undefined, fallback: string): string {
  return value?.trim() || fallback;
}

function formatTimestamp(timestamp: number | null): string {
  if (!timestamp) {
    return "Recently";
  }

  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? "Recently" : date.toLocaleString();
}

function formatDuration(count: number, label: string): string {
  return `${String(count)} ${label}${count === 1 ? "" : "s"}`;
}

function qualityLabel(status: ContextQualitySummary["status"]): string {
  switch (status) {
    case "healthy":
      return "Healthy";
    case "critical":
      return "Critical";
    case "warning":
      return "Warning";
    default:
      return "Unknown";
  }
}

function getQualityTone(status: ContextQualitySummary["status"]): ToneTokens {
  if (status === "healthy") {
    return {
      borderColor: "rgba(74, 222, 128, 0.4)",
      backgroundColor: "rgba(74, 222, 128, 0.1)",
      foregroundColor: "#4ade80",
    };
  }

  if (status === "critical") {
    return {
      borderColor: "rgba(248, 113, 113, 0.4)",
      backgroundColor: "rgba(248, 113, 113, 0.1)",
      foregroundColor: "#f87171",
    };
  }

  if (status === "warning") {
    return {
      borderColor: "rgba(250, 204, 21, 0.4)",
      backgroundColor: "rgba(250, 204, 21, 0.1)",
      foregroundColor: "#facc15",
    };
  }

  return {
    borderColor: "rgba(255, 255, 255, 0.15)",
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    foregroundColor: "rgba(255, 255, 255, 0.8)",
  };
}

function getTagTone(tag: string): ToneTokens {
  if (isWarningTag(tag)) {
    return {
      borderColor: "rgba(251, 146, 60, 0.4)",
      backgroundColor: "rgba(251, 146, 60, 0.1)",
      foregroundColor: "#fb923c",
    };
  }

  return {
    borderColor: "rgba(167, 139, 250, 0.4)",
    backgroundColor: "rgba(167, 139, 250, 0.1)",
    foregroundColor: "#a78bfa",
  };
}

function flattenColumns(columns: ContextColumn[]): ContextColumn[] {
  return [...columns];
}

function buildSqlSnippet(sql: string): string {
  const normalized = sql.trim().replace(/\s+/g, " ");
  if (normalized.length <= 220) {
    return normalized;
  }
  return `${normalized.slice(0, 217)}...`;
}

function SectionHeading({
  icon,
  title,
  subtitle,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
}): JSX.Element {
  return (
    <div className="mb-3 flex items-start justify-between gap-3">
      <div className="flex items-start gap-2">
        <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg glass-card border border-white/10 text-white group-hover:scale-110 transition-transform shadow-[0_0_15px_rgba(255,255,255,0.1)]">
          {icon}
        </div>
        <div>
          <div className="text-sm font-semibold leading-5" style={{ color: "#fff" }}>
            {title}
          </div>
          {subtitle ? (
            <div className="mt-0.5 text-xs" style={{ color: "var(--vscode-editor-foreground)", opacity: 0.7 }}>
              {subtitle}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function ActionLink({ href, label, icon }: { href: string | null; label: string; icon: React.ReactNode }): JSX.Element {
  const disabled = !href;

  return (
    <a
      href={href ?? undefined}
      target="_blank"
      rel="noreferrer"
      aria-disabled={disabled}
      className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition glass-card hover:scale-105 hover:shadow-[0_0_15px_rgba(255,255,255,0.1)]"
      style={{
        borderColor: disabled ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.15)",
        color: disabled ? "rgba(255,255,255,0.4)" : "#fff",
        pointerEvents: disabled ? "none" : "auto",
        opacity: disabled ? 0.45 : 1,
      }}
    >
      {icon}
      <span>{label}</span>
    </a>
  );
}

function StatusPill({
  label,
  status,
}: {
  label: string;
  status: ContextQualitySummary["status"] | "info";
}): JSX.Element {
  if (status === "info") {
    return (
      <span
        className="inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em]"
        style={{
          borderColor: "var(--vscode-input-border)",
          background: "color-mix(in srgb, var(--vscode-editor-foreground) 6%, transparent)",
          color: "var(--vscode-editor-foreground)",
        }}
      >
        {label}
      </span>
    );
  }

  const tone = getQualityTone(status);
  return (
    <span
      className="inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em]"
      style={{
        borderColor: tone.borderColor,
        background: tone.backgroundColor,
        color: tone.foregroundColor,
      }}
    >
      {label}
    </span>
  );
}

const DASHBOARD_VIEWS: Array<{ id: DashboardViewMode; label: string; description: string }> = [
  {
    id: "overview",
    label: "Overview",
    description: "Summary, metadata, lineage, and quality",
  },
  {
    id: "metadata",
    label: "Metadata",
    description: "Descriptions, owners, tags, and columns",
  },
  {
    id: "lineage",
    label: "Lineage",
    description: "Upstream and downstream dependencies",
  },
  {
    id: "quality",
    label: "Quality",
    description: "Latest test results and status",
  },
  {
    id: "workspace",
    label: "SQL Workspace",
    description: "Write queries & inspect tables",
  },
];

function getEmptyStateCopy(view: DashboardViewMode): { title: string; description: string; cards: Array<{ title: string; body: string }> } {
  switch (view) {
    case "metadata":
      return {
        title: "Metadata",
        description: "Use this view to inspect descriptions, owners, tags, and column-level structure once a reference is resolved.",
        cards: [
          { title: "Descriptions", body: "Table and column descriptions from OpenMetadata" },
          { title: "Owners", body: "Primary owners and governance contacts" },
          { title: "Tags", body: "Classification, sensitivity, and lifecycle tags" },
        ],
      };
    case "lineage":
      return {
        title: "Lineage",
        description: "Use this view to inspect upstream and downstream dependencies for the current table or model.",
        cards: [
          { title: "Upstream", body: "Tables feeding this asset" },
          { title: "Downstream", body: "Tables and models depending on it" },
          { title: "Graph", body: "Interactive dependency graph rendered in the panel" },
        ],
      };
    case "quality":
      return {
        title: "Quality",
        description: "Use this view to review attached test suites and the most recent pass/fail outcomes.",
        cards: [
          { title: "Suites", body: "Attached test suites and ownership" },
          { title: "Results", body: "Latest pass, fail, and aborted outcomes" },
          { title: "Status", body: "Summary badge driven by the newest results" },
        ],
      };
    case "workspace":
      return {
        title: "SQL Workspace",
        description: "Write SQL queries and get instant metadata context for referenced tables.",
        cards: [
          { title: "Live Parse", body: "Tables are detected as you type FROM, JOIN, INTO" },
          { title: "Inspect", body: "Click any detected table to see its full metadata" },
          { title: "Navigate", body: "Jump to Lineage, Quality, or Schema from here" },
        ],
      };
    default:
      return {
        title: "Chronos-Lens Context",
        description: "Open a SQL or dbt reference to inspect OpenMetadata context.",
        cards: [
          { title: "Metadata", body: "Descriptions, owners, and tags" },
          { title: "Lineage", body: "Upstream and downstream dependencies" },
          { title: "Quality", body: "Latest test results and status" },
        ],
      };
  }
}

function DashboardTabs({
  value,
  onChange,
}: {
  value: DashboardViewMode;
  onChange: (view: DashboardViewMode) => void;
}): JSX.Element {
  return (
    <div className="flex flex-wrap gap-2 rounded-2xl glass-card p-2 border-0">
      {DASHBOARD_VIEWS.map((view) => {
        const active = value === view.id;
        return (
          <button
            key={view.id}
            type="button"
            onClick={() => onChange(view.id)}
            className={`flex min-w-[132px] flex-1 flex-col items-start rounded-xl border px-3 py-2 text-left transition transform hover:scale-[1.02] duration-300 ${active ? 'glass-panel shadow-[0_0_20px_rgba(255,255,255,0.1)]' : 'glass-card opacity-70 hover:opacity-100'}`}
            style={{ borderColor: active ? "rgba(255,255,255,0.3)" : "rgba(255,255,255,0.1)", color: "#fff" }}
            aria-pressed={active}
          >
            <span className="text-sm font-semibold">{view.label}</span>
            <span className="mt-0.5 text-[11px] opacity-70">{view.description}</span>
          </button>
        );
      })}
    </div>
  );
}

export function ChronosContextDashboard({ context }: ChronosContextDashboardProps): JSX.Element {
  const [copyLabel, setCopyLabel] = useState<"idle" | "copied">("idle");
  const [activeView, setActiveView] = useState<DashboardViewMode>(context?.viewMode ?? "overview");

  // Resolved context from workspace Execute — overrides the initial context
  const [resolvedCtx, setResolvedCtx] = useState<TableContextPayload | null>(null);
  const effectiveContext = resolvedCtx ?? context;
  const table = effectiveContext?.table;
  const hasTable = Boolean(table?.id);

  const sortedColumns = useMemo(() => (table ? flattenColumns(table.columns) : []), [table]);
  const qualityTone = getQualityTone(effectiveContext?.quality.status ?? "unknown");

  useEffect(() => {
    setActiveView(context?.viewMode ?? "overview");
  }, [context?.viewMode, table?.id]);

  // Listen for resolved context from extension host (workspace in-place resolution)
  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const msg = event.data;
      if (msg?.type === "resolvedContext" && msg.context) {
        setResolvedCtx(msg.context);
        setIsExecuting(false);
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, []);

  const isOverview = activeView === "overview";
  const showMetadata = isOverview || activeView === "metadata";
  const showLineage = isOverview || activeView === "lineage";
  const showQuality = isOverview || activeView === "quality";
  const showWorkspace = activeView === "workspace";
  const emptyStateCopy = getEmptyStateCopy(activeView);

  const [sqlText, setSqlText] = useState(context?.workspace?.sqlText ?? "");
  const [detectedTables, setDetectedTables] = useState<string[]>(context?.workspace?.detectedTables ?? []);
  const [isExecuting, setIsExecuting] = useState(false);

  // ... SQL_EXAMPLES stay as-is but are already above ...

  const [queryColumns, setQueryColumns] = useState<string[]>(context?.workspace?.queryColumns ?? []);
  const [hasExecuted, setHasExecuted] = useState(!!context?.workspace);

  const SQL_EXAMPLES = [
    {
      label: "Order Analysis",
      sql: `SELECT
  o.order_id,
  o.customer_id,
  o.total_price,
  o.discount_code,
  o.processed_at,
  c.first_name,
  c.last_name,
  c.email
FROM sample_data.ecommerce_db.shopify.fact_order o
JOIN sample_data.ecommerce_db.shopify.dim_customer c
  ON o.customer_id = c.customer_id
ORDER BY o.total_price DESC;`,
    },
    {
      label: "Address Breakdown",
      sql: `SELECT
  a.city,
  a.region,
  a.country,
  a.first_name,
  a.last_name,
  a.phone
FROM sample_data.ecommerce_db.shopify.dim_address a
WHERE a.country = 'US'
ORDER BY a.city;`,
    },
    {
      label: "Sales Report",
      sql: `SELECT
  s.sale_id,
  s.order_id,
  s.product_id,
  s.quantity,
  s.gross_sales,
  s.net_sales,
  s.total_sales,
  s.currency,
  s.happened_at
FROM sample_data.ecommerce_db.shopify.fact_sale s
WHERE s.is_deleted = false;`,
    },
    {
      label: "Full Lineage Join",
      sql: `SELECT
  o.order_id,
  o.total_price,
  o.billing_address_id,
  c.first_name,
  c.last_name,
  c.email,
  c.total_order_count,
  a.city,
  a.country,
  s.gross_sales,
  s.net_sales,
  s.quantity
FROM sample_data.ecommerce_db.shopify.fact_order o
JOIN sample_data.ecommerce_db.shopify.dim_customer c ON o.customer_id = c.customer_id
JOIN sample_data.ecommerce_db.shopify.dim_address a ON o.billing_address_id = a.address_id
JOIN sample_data.ecommerce_db.shopify.fact_sale s ON o.order_id = s.order_id;`,
    },
  ];

  function parseTables(value: string): string[] {
    const tablePattern = /(?:FROM|JOIN|INTO|UPDATE|TABLE)\s+([a-zA-Z_][a-zA-Z0-9_.]*)/gi;
    const found = new Set<string>();
    let match;
    while ((match = tablePattern.exec(value)) !== null) {
      const ref = match[1].trim();
      if (ref && !ref.toLowerCase().startsWith("select") && ref.length > 1) {
        found.add(ref);
      }
    }
    return Array.from(found);
  }

  function parseQueryColumns(sql: string): string[] {
    // Extract column references from SELECT ... FROM
    const selectMatch = sql.match(/SELECT\s+([\s\S]*?)\s+FROM\s/i);
    if (!selectMatch) { return []; }
    const selectClause = selectMatch[1];
    if (selectClause.trim() === "*") { return ["*"]; }

    const cols: string[] = [];
    const parts = selectClause.split(",");
    for (const part of parts) {
      const cleaned = part.trim();
      // Handle "alias.column AS name" or "alias.column" or just "column"
      const asMatch = cleaned.match(/\bAS\s+(\w+)/i);
      // Get the actual column name (before AS, after dot)
      const colRef = cleaned.replace(/\s+AS\s+\w+/i, "").trim();
      // Handle expressions like "a.city || ', ' || a.country"
      const simpleCol = colRef.match(/(\w+)\.(\w+)/);
      if (simpleCol) {
        cols.push(simpleCol[2]);
      } else {
        const plainCol = colRef.match(/^(\w+)$/);
        if (plainCol) {
          cols.push(plainCol[1]);
        }
      }
      // Also add the alias if present
      if (asMatch) {
        cols.push(asMatch[1]);
      }
    }
    return [...new Set(cols)];
  }

  function handleSqlChange(value: string): void {
    setSqlText(value);
    setDetectedTables(parseTables(value));
  }

  function executeQuery(): void {
    const tables = parseTables(sqlText);
    setDetectedTables(tables);
    if (tables.length === 0) { return; }
    setIsExecuting(true);
    setHasExecuted(true);
    setQueryColumns(parseQueryColumns(sqlText));
    const vscode = (window as any).__vscode;
    if (vscode) {
      // Request table resolution WITHOUT reopening the panel
      vscode.postMessage({
        type: "resolveTableInPlace",
        tableName: tables[0],
      });
    }
    // The loading state stays until we get a response or timeout
    setTimeout(() => setIsExecuting(false), 2000);
  }

  async function copyFullyQualifiedName(): Promise<void> {
    if (!table?.fullyQualifiedName) {
      return;
    }

    try {
      await navigator.clipboard.writeText(table.fullyQualifiedName);
      setCopyLabel("copied");
      window.setTimeout(() => setCopyLabel("idle"), 1500);
    } catch {
      setCopyLabel("idle");
    }
  }

  if (!hasTable || !table || !context) {
    return (
      <div
        className="flex h-full w-full items-center justify-center px-6 py-8 relative"
      >
      <div className="absolute inset-0 bg-[#09090b]">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-900/20 via-[#09090b] to-[#09090b] animate-mesh opacity-60" />
      </div>
      <div className="relative z-10 w-full flex justify-center">
        <div className="max-w-2xl rounded-2xl glass-panel p-8 shadow-2xl backdrop-blur-3xl transform transition-all hover:shadow-[0_0_40px_rgba(59,130,246,0.15)]">
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 items-center justify-center rounded-xl border"
              style={{
                borderColor: "var(--vscode-focusBorder)",
                background: "color-mix(in srgb, var(--vscode-focusBorder) 10%, var(--vscode-editor-background))",
              }}
            >
              <Database size={18} style={{ color: "var(--vscode-focusBorder)" }} />
            </div>
            <div>
              <div className="text-lg font-semibold">{emptyStateCopy.title}</div>
              <div className="text-sm opacity-75">{emptyStateCopy.description}</div>
            </div>
          </div>

          <div className="mt-5">
            <DashboardTabs value={activeView} onChange={setActiveView} />
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {emptyStateCopy.cards.map((card) => (
              <div key={card.title} className="rounded-xl glass-card p-4 hover:-translate-y-1 hover:shadow-lg transition-transform duration-300">
                <div className="mb-1 text-xs uppercase tracking-[0.14em] opacity-70">{card.title}</div>
                <div className="text-sm">{card.body}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#09090b]">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-900/20 via-[#09090b] to-[#09090b] animate-mesh" />
      <div className="relative h-full w-full overflow-auto px-4 py-6 md:px-6 md:py-8 backdrop-blur-[2px] transition-all">
      <div className="mx-auto flex w-full max-w-[1680px] flex-col gap-4">
        <section className="glass-panel rounded-3xl p-5 shadow-[0_0_50px_rgba(0,0,0,0.5)] md:p-8 transform transition-all duration-500 hover:shadow-[0_0_40px_rgba(99,102,241,0.15)] lg:mb-2">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill label={normalizeText(table.tableType, "Table")} status="info" />
                <StatusPill label={normalizeText(table.serviceType, "Unknown service")} status="info" />
                <StatusPill label={normalizeText(table.entityStatus, "Unknown status")} status="info" />
                {table.dataModel?.modelType ? <StatusPill label={table.dataModel.modelType} status="info" /> : null}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.16em] opacity-70">
                <span>OpenMetadata Context</span>
                <ArrowRight size={12} />
                <span className="truncate">{table.fullyQualifiedName}</span>
              </div>

              <div className="mt-3 text-3xl font-bold leading-tight md:text-4xl text-glow bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400">{table.displayName}</div>
              <p className="mt-3 max-w-4xl text-sm leading-6 opacity-85">{table.description}</p>

              <div className="mt-4 flex flex-wrap gap-2">
                {table.tags.map((tag) => {
                  const tone = getTagTone(tag);
                  return (
                    <span
                      key={tag}
                      className="inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium"
                      style={{
                        borderColor: tone.borderColor,
                        background: tone.backgroundColor,
                        color: tone.foregroundColor,
                      }}
                    >
                      {tag}
                    </span>
                  );
                })}
              </div>

                <div className="mt-5">
                  <DashboardTabs value={activeView} onChange={setActiveView} />
                </div>
            </div>

            <div className="flex shrink-0 flex-col gap-2 xl:items-end">
              <div className="flex flex-wrap gap-2 xl:justify-end">
                <ActionLink href={effectiveContext.links.table} label="Open in OpenMetadata" icon={<ExternalLink size={14} />} />
                <ActionLink href={effectiveContext.links.lineage} label="Lineage" icon={<Layers3 size={14} />} />
                <ActionLink href={effectiveContext.links.tests} label="Tests" icon={<TestTube2 size={14} />} />
                <ActionLink href={effectiveContext.links.table ? effectiveContext.links.table + "/schema" : null} label="Schema" icon={<Table2 size={14} />} />
                <ActionLink href={effectiveContext.links.table ? effectiveContext.links.table + "/profiler" : null} label="Profiler" icon={<Database size={14} />} />
                <button
                  type="button"
                  onClick={() => { void copyFullyQualifiedName(); }}
                  className="inline-flex items-center gap-2 rounded-md border border-white/10 px-3 py-2 text-xs font-medium transition glass-card hover:scale-105 hover:bg-white/10 hover:shadow-[0_0_15px_rgba(255,255,255,0.15)]"
                  style={{ color: "#fff" }}
                >
                  {copyLabel === "copied" ? <CheckCircle2 size={14} /> : <Copy size={14} />}
                  <span>{copyLabel === "copied" ? "Copied" : "Copy FQN"}</span>
                </button>
              </div>

              <div className="grid gap-2 sm:grid-cols-3 xl:min-w-[540px]">
                <div className="rounded-xl glass-card p-4 hover:-translate-y-1 hover:shadow-lg transition-transform duration-300">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] opacity-70">
                    <Users size={12} />
                    <span>Owner</span>
                  </div>
                  <div className="mt-2 text-sm font-medium">
                    {table.owners.length > 0 ? normalizeText(table.owners[0].displayName, "Unknown owner") : "Unknown owner"}
                  </div>
                  <div className="mt-1 text-xs opacity-75">
                    {table.owners.length > 1 ? `${table.owners.length} owners connected` : "Single owner context"}
                  </div>
                </div>

                <div className="rounded-xl glass-card p-4 hover:-translate-y-1 hover:shadow-lg transition-transform duration-300" style={{ borderLeft: `3px solid ${qualityTone.borderColor}` }}>
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] opacity-70">
                    <ShieldCheck size={12} />
                    <span>Quality</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <span
                      className="rounded-full border px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.12em]"
                      style={{
                        borderColor: qualityTone.borderColor,
                        background: qualityTone.backgroundColor,
                        color: qualityTone.foregroundColor,
                      }}
                    >
                      {qualityLabel(effectiveContext.quality.status)}
                    </span>
                    <span className="text-xs opacity-75">{formatDuration(effectiveContext.quality.total, "test")}</span>
                  </div>
                  <div className="mt-1 text-xs opacity-75">
                    {effectiveContext.quality.failed > 0
                      ? `${effectiveContext.quality.failed} failed`
                      : effectiveContext.quality.passed > 0
                        ? `${effectiveContext.quality.passed} passed`
                        : "No latest results"}
                  </div>
                </div>

                <div className="rounded-xl glass-card p-4 hover:-translate-y-1 hover:shadow-lg transition-transform duration-300" style={{ borderLeft: "3px solid rgba(96, 165, 250, 0.4)" }}>
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] opacity-70">
                    <Clock3 size={12} />
                    <span>Freshness</span>
                  </div>
                  <div className="mt-2 text-sm font-medium">
                    {effectiveContext.freshness?.lastUpdated
                      ? formatTimestamp(effectiveContext.freshness.lastUpdated)
                      : "Unknown"}
                  </div>
                  <div className="mt-1 text-xs opacity-75">
                    {effectiveContext.freshness?.pipelineName
                      ? `Pipeline: ${effectiveContext.freshness.pipelineName}`
                      : "Last metadata update"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          {showMetadata ? (
            <div className="flex min-w-0 flex-col gap-4">
              <div className="glass-panel rounded-3xl p-6 shadow-[0_0_30px_rgba(0,0,0,0.3)] transition-all hover:shadow-[0_0_30px_rgba(255,255,255,0.05)]">
                <SectionHeading
                  icon={<Table2 size={16} />}
                  title="Columns"
                  subtitle="Column type and tag metadata from OpenMetadata"
                />

                {sortedColumns.length === 0 ? (
                  <div className="rounded-xl border p-4 text-sm opacity-75" style={{ borderColor: "var(--vscode-input-border)" }}>
                    No columns available for this entity.
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-xl border" style={{ borderColor: "var(--vscode-input-border)" }}>
                    <div className="grid grid-cols-[1.5fr_0.7fr_1.1fr_1.2fr] gap-3 border-b px-4 py-3 text-[11px] uppercase tracking-[0.14em] opacity-70">
                      <span>Name</span>
                      <span>Type</span>
                      <span>Tags</span>
                      <span>Description</span>
                    </div>
                    <div className="divide-y" style={{ borderColor: "var(--vscode-input-border)" }}>
                      {sortedColumns.map((column) => {
                        const type = column.dataType.trim() || "unknown";
                        const columnTags = column.tags.length > 0 ? column.tags : [];

                        return (
                          <div
                            key={column.fullyQualifiedName}
                            className="grid grid-cols-[1.5fr_0.7fr_1.1fr_1.2fr] gap-3 px-4 py-3 text-sm"
                            style={{
                              paddingLeft: `calc(1rem + ${column.depth * 1.15}rem)`,
                            }}
                          >
                            <div className="min-w-0">
                              <div className="truncate font-medium">{column.name}</div>
                              <div className="mt-1 truncate text-xs opacity-70">{column.fullyQualifiedName}</div>
                            </div>
                            <div className="font-mono text-xs uppercase tracking-[0.14em] opacity-85">{type}</div>
                            <div className="flex flex-wrap gap-1.5">
                              {columnTags.length > 0 ? (
                                columnTags.map((tag) => {
                                  const tone = getTagTone(tag);
                                  return (
                                    <span
                                      key={`${column.fullyQualifiedName}-${tag}`}
                                      className="rounded-full border px-2 py-0.5 text-[11px]"
                                      style={{
                                        borderColor: tone.borderColor,
                                        background: tone.backgroundColor,
                                        color: tone.foregroundColor,
                                      }}
                                    >
                                      {tag}
                                    </span>
                                  );
                                })
                              ) : (
                                <span className="text-xs opacity-55">None</span>
                              )}
                            </div>
                            <div className="min-w-0 text-xs leading-5 opacity-80">
                              {normalizeText(column.description, "No description")}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {table.dataModel ? (
                <div className="glass-panel rounded-3xl p-6 shadow-[0_0_30px_rgba(0,0,0,0.3)] transition-all hover:shadow-[0_0_30px_rgba(255,255,255,0.05)]">
                  <SectionHeading
                    icon={<BookText size={16} />}
                    title={`${normalizeText(table.dataModel.modelType, "Model")} Model`}
                    subtitle="dbt or transformation metadata attached to the table"
                  />

                  <div className="grid gap-4 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
                    <div className="rounded-xl border p-4" style={{ borderColor: "var(--vscode-input-border)" }}>
                      <div className="text-xs uppercase tracking-[0.14em] opacity-70">Description</div>
                      <div className="mt-2 text-sm leading-6">{normalizeText(table.dataModel.description, "No data model description available.")}</div>
                      <div className="mt-4 text-xs uppercase tracking-[0.14em] opacity-70">Model columns</div>
                      <div className="mt-2 flex flex-col gap-2">
                        {table.dataModel.columns.length > 0 ? (
                          table.dataModel.columns.map((column) => (
                            <div key={`${column.name}-${column.dataType}`} className="rounded-lg border px-3 py-2" style={{ borderColor: "var(--vscode-input-border)" }}>
                              <div className="flex items-center justify-between gap-2">
                                <div className="text-sm font-medium">{column.name}</div>
                                <div className="font-mono text-[11px] uppercase tracking-[0.14em] opacity-75">{column.dataType}</div>
                              </div>
                              <div className="mt-1 text-xs opacity-75">{normalizeText(column.description, "No description")}</div>
                            </div>
                          ))
                        ) : (
                          <div className="text-sm opacity-75">No column annotations available.</div>
                        )}
                      </div>
                    </div>

                    <div className="rounded-xl border p-4" style={{ borderColor: "var(--vscode-input-border)" }}>
                      <div className="text-xs uppercase tracking-[0.14em] opacity-70">SQL</div>
                      <pre
                        className="mt-2 max-h-[420px] overflow-auto whitespace-pre-wrap rounded-lg border p-3 text-xs leading-6"
                        style={{
                          borderColor: "var(--vscode-input-border)",
                          background: "color-mix(in srgb, var(--vscode-editor-foreground) 6%, var(--vscode-editor-background))",
                        }}
                      >
                        {buildSqlSnippet(table.dataModel.sql)}
                      </pre>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {showQuality ? (
            <div className="flex min-w-0 flex-col gap-4">
              <div className="glass-panel rounded-3xl p-6 shadow-[0_0_30px_rgba(0,0,0,0.3)] transition-all hover:shadow-[0_0_30px_rgba(255,255,255,0.05)]">
              <div className="flex items-center justify-between">
                <SectionHeading
                  icon={<ShieldAlert size={16} />}
                  title="Latest Quality Results"
                  subtitle="Most recent test outcome for each connected test case"
                />
                <button
                  type="button"
                  onClick={() => {
                    const vscode = (window as any).__vscode;
                    if (vscode) {
                      vscode.postMessage({ type: "runTests" });
                    }
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-semibold transition-all hover:scale-105 hover:shadow-[0_0_20px_rgba(34,197,94,0.2)]"
                  style={{
                    borderColor: "rgba(34,197,94,0.4)",
                    background: "rgba(34,197,94,0.1)",
                    color: "#22c55e",
                  }}
                >
                  <Play size={14} />
                  <span>Run Tests</span>
                </button>
              </div>
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="rounded-xl glass-card p-4 hover:-translate-y-1 hover:shadow-lg transition-transform duration-300">
                    <div className="text-[11px] uppercase tracking-[0.14em] opacity-70">Passed</div>
                    <div className="mt-2 text-lg font-semibold">{effectiveContext.quality.passed}</div>
                  </div>
                  <div className="rounded-xl glass-card p-4 hover:-translate-y-1 hover:shadow-lg transition-transform duration-300" style={{ borderLeft: `3px solid ${qualityTone.borderColor}` }}>
                    <div className="text-[11px] uppercase tracking-[0.14em] opacity-70">Failed</div>
                    <div className="mt-2 text-lg font-semibold">{effectiveContext.quality.failed}</div>
                  </div>
                  <div className="rounded-xl glass-card p-4 hover:-translate-y-1 hover:shadow-lg transition-transform duration-300" style={{ borderLeft: `3px solid ${qualityTone.borderColor}` }}>
                    <div className="text-[11px] uppercase tracking-[0.14em] opacity-70">Aborted</div>
                    <div className="mt-2 text-lg font-semibold">{effectiveContext.quality.aborted}</div>
                  </div>
                  <div className="rounded-xl glass-card p-4 hover:-translate-y-1 hover:shadow-lg transition-transform duration-300">
                    <div className="text-[11px] uppercase tracking-[0.14em] opacity-70">Total</div>
                    <div className="mt-2 text-lg font-semibold">{effectiveContext.quality.total}</div>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <span
                    className="rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em]"
                    style={{
                      borderColor: qualityTone.borderColor,
                      background: qualityTone.backgroundColor,
                      color: qualityTone.foregroundColor,
                    }}
                  >
                    {qualityLabel(effectiveContext.quality.status)}
                  </span>
                  <span className="text-xs opacity-75">
                    {effectiveContext.quality.suiteDisplayName ?? effectiveContext.quality.suiteName ?? "No test suite connected"}
                  </span>
                </div>

                <div className="mt-4 flex flex-col gap-2">
                  {effectiveContext.quality.recentResults.length > 0 ? (
                    effectiveContext.quality.recentResults.map((result) => {
                      const tone = getQualityTone(
                        result.status.trim().toLowerCase() === "success"
                          ? "healthy"
                          : result.status.trim().toLowerCase() === "failed"
                            ? "critical"
                            : result.status.trim().toLowerCase() === "aborted"
                              ? "warning"
                              : "unknown"
                      );

                      return (
                        <div
                          key={result.testCaseId}
                          className="rounded-xl border p-3"
                          style={{ borderColor: tone.borderColor }}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="truncate text-sm font-medium">{result.testCaseName}</div>
                              <div className="mt-1 text-xs opacity-70">{result.testCaseFullyQualifiedName}</div>
                            </div>
                            <span
                              className="rounded-full border px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]"
                              style={{
                                borderColor: tone.borderColor,
                                background: tone.backgroundColor,
                                color: tone.foregroundColor,
                              }}
                            >
                              {normalizeText(result.status, "Unknown")}
                            </span>
                          </div>
                          <div className="mt-3 flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] opacity-65">
                            <Clock3 size={11} />
                            <span>{formatTimestamp(result.timestamp)}</span>
                          </div>
                          <div className="mt-2 text-sm leading-6 opacity-85">{result.result}</div>
                          <div className="mt-3 flex items-center gap-2 text-xs opacity-70">
                            <span>{result.ownerName}</span>
                            {result.entityLink ? (
                              <a href={result.entityLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline decoration-dotted underline-offset-2">
                                <ExternalLink size={12} />
                                Open test
                              </a>
                            ) : null}
                          </div>
                        </div>
                      );
                    })
                  ) : effectiveContext.quality.total > 0 ? (
                    <div className="rounded-xl border p-4 text-sm" style={{ borderColor: "rgba(251,191,36,0.3)", background: "rgba(251,191,36,0.04)" }}>
                      <div className="flex items-center gap-2 font-medium" style={{ color: "#fbbf24" }}>
                        <Clock3 size={14} />
                        {effectiveContext.quality.total} test{effectiveContext.quality.total > 1 ? "s" : ""} registered but not yet executed
                      </div>
                      <div className="mt-2 text-xs opacity-70">
                        Click <strong>Run Tests</strong> above to execute them, or run your test suite from OpenMetadata.
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border p-4 text-sm opacity-75" style={{ borderColor: "var(--vscode-input-border)" }}>
                      No test cases are attached to this table yet. Create tests in OpenMetadata to see quality data here.
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : null}

          {showLineage ? (
            <div className="flex min-w-0 flex-col gap-4">
              <div className="glass-panel rounded-3xl p-6 shadow-[0_0_30px_rgba(0,0,0,0.3)] transition-all hover:shadow-[0_0_30px_rgba(255,255,255,0.05)]">
                <SectionHeading
                  icon={<Layers3 size={16} />}
                  title="Lineage"
                  subtitle="Interactive left-to-right dependency graph"
                />
                <div className="h-[620px] overflow-hidden rounded-xl border" style={{ borderColor: "var(--vscode-input-border)" }}>
                  <ChronosLineageGraph lineage={effectiveContext.lineage} />
                </div>
              </div>
            </div>
          ) : null}

          {showWorkspace ? (
            <div className="flex min-w-0 flex-col gap-4">
              <div className="glass-panel rounded-3xl p-6 shadow-[0_0_30px_rgba(0,0,0,0.3)] transition-all hover:shadow-[0_0_30px_rgba(255,255,255,0.05)]">
                <SectionHeading
                  icon={<Code2 size={16} />}
                  title="SQL Workspace"
                  subtitle="Write SQL queries, then click Execute to inspect referenced tables"
                />

                {/* Example query templates */}
                <div className="mt-4 mb-3">
                  <div className="text-[11px] uppercase tracking-[0.14em] opacity-50 mb-2">Quick Templates</div>
                  <div className="flex flex-wrap gap-2">
                    {SQL_EXAMPLES.map((ex) => (
                      <button
                        key={ex.label}
                        type="button"
                        onClick={() => handleSqlChange(ex.sql)}
                        className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-all hover:scale-105 cursor-pointer"
                        style={{
                          borderColor: "rgba(168,85,247,0.3)",
                          background: "rgba(168,85,247,0.06)",
                          color: "#c4b5fd",
                        }}
                      >
                        <Zap size={10} />
                        {ex.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* SQL Editor */}
                <div className="relative">
                  <textarea
                    value={sqlText}
                    onChange={(e) => handleSqlChange(e.target.value)}
                    placeholder={"-- Write your SQL here or click a template above\n-- Then click ▶ Execute Query to inspect tables\n\nSELECT *\nFROM sample_data.ecommerce_db.shopify.fact_order\nWHERE status = 'completed';"}
                    spellCheck={false}
                    className="w-full rounded-xl border px-4 py-3 text-sm font-mono leading-6 outline-none transition-all focus:shadow-[0_0_20px_rgba(59,130,246,0.15)] resize-y"
                    style={{
                      minHeight: "180px",
                      background: "rgba(0,0,0,0.4)",
                      borderColor: "rgba(255,255,255,0.15)",
                      color: "#e2e8f0",
                      caretColor: "#60a5fa",
                    }}
                    rows={8}
                  />
                  {detectedTables.length > 0 ? (
                    <div className="absolute top-3 right-3 flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] uppercase tracking-[0.12em]" style={{ background: "rgba(34,197,94,0.15)", color: "#86efac" }}>
                      <Search size={10} />
                      {detectedTables.length} table{detectedTables.length > 1 ? "s" : ""} found
                    </div>
                  ) : null}
                </div>

                {/* Execute button */}
                <div className="mt-4 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={executeQuery}
                    disabled={detectedTables.length === 0 || isExecuting}
                    className="inline-flex items-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-semibold transition-all hover:scale-105 disabled:opacity-40 disabled:hover:scale-100 cursor-pointer"
                    style={{
                      borderColor: detectedTables.length > 0 ? "rgba(34,197,94,0.5)" : "rgba(255,255,255,0.15)",
                      background: detectedTables.length > 0 ? "rgba(34,197,94,0.12)" : "rgba(255,255,255,0.05)",
                      color: detectedTables.length > 0 ? "#86efac" : "#94a3b8",
                    }}
                  >
                    {isExecuting ? (
                      <>
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                        Resolving...
                      </>
                    ) : (
                      <>
                        <Play size={14} />
                        Execute Query
                      </>
                    )}
                  </button>
                  {detectedTables.length > 0 && !isExecuting ? (
                    <span className="text-xs opacity-50">
                      Will inspect: <span className="font-mono text-blue-300">{detectedTables[0].split(".").pop()}</span>
                      {detectedTables.length > 1 ? ` +${detectedTables.length - 1} more` : ""}
                    </span>
                  ) : sqlText.trim().length > 0 && detectedTables.length === 0 ? (
                    <span className="text-xs opacity-40">No tables detected — use FROM, JOIN, INTO keywords</span>
                  ) : null}
                </div>

                {/* Detected tables list */}
                {detectedTables.length > 0 ? (
                  <div className="mt-4 pt-4" style={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}>
                    <div className="text-[11px] uppercase tracking-[0.14em] opacity-50 mb-2 flex items-center gap-1.5">
                      <Table2 size={12} />
                      Referenced Tables
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {detectedTables.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => {
                            const vscode = (window as any).__vscode;
                            if (vscode) {
                              vscode.postMessage({ type: "resolveTable", tableName: t });
                              setActiveView("overview");
                            }
                          }}
                          className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-all hover:scale-105 hover:shadow-[0_0_15px_rgba(59,130,246,0.2)] cursor-pointer"
                          style={{
                            borderColor: "rgba(59,130,246,0.4)",
                            background: "rgba(59,130,246,0.08)",
                            color: "#93c5fd",
                          }}
                        >
                          <Database size={12} />
                          <span className="font-mono">{t}</span>
                          <ArrowRight size={10} className="opacity-50" />
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Query Analysis — only shown after executing */}
              {hasExecuted && table && table.fullyQualifiedName ? (
                <div className="glass-panel rounded-3xl p-6 shadow-[0_0_30px_rgba(0,0,0,0.3)]">
                  <SectionHeading
                    icon={<Database size={16} />}
                    title="Query Analysis"
                    subtitle={`Resolved: ${table.fullyQualifiedName}`}
                  />

                  {/* Table overview stats */}
                  <div className="mt-4 grid gap-3 sm:grid-cols-4">
                    <div className="rounded-xl glass-card p-3">
                      <div className="text-[10px] uppercase tracking-[0.14em] opacity-50">Table</div>
                      <div className="mt-1 text-sm font-semibold font-mono">{table.displayName || table.fullyQualifiedName.split(".").pop()}</div>
                    </div>
                    <div className="rounded-xl glass-card p-3">
                      <div className="text-[10px] uppercase tracking-[0.14em] opacity-50">Total Columns</div>
                      <div className="mt-1 text-sm font-semibold">{effectiveContext?.table?.columns?.length ?? 0}</div>
                    </div>
                    <div className="rounded-xl glass-card p-3">
                      <div className="text-[10px] uppercase tracking-[0.14em] opacity-50">Query Columns</div>
                      <div className="mt-1 text-sm font-semibold">{queryColumns.includes("*") ? "All (*)" : queryColumns.length}</div>
                    </div>
                    <div className="rounded-xl glass-card p-3">
                      <div className="text-[10px] uppercase tracking-[0.14em] opacity-50">Owner</div>
                      <div className="mt-1 text-sm font-semibold">{effectiveContext?.table?.owners?.[0]?.name ?? "Unassigned"}</div>
                    </div>
                  </div>

                  {/* Tags */}
                  {effectiveContext?.table?.tags && effectiveContext.table.tags.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {effectiveContext.table.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium"
                          style={{
                            background: isWarningTag(tag) ? "rgba(239,68,68,0.12)" : "rgba(59,130,246,0.1)",
                            color: isWarningTag(tag) ? "#fca5a5" : "#93c5fd",
                            border: `1px solid ${isWarningTag(tag) ? "rgba(239,68,68,0.3)" : "rgba(59,130,246,0.2)"}`,
                          }}
                        >
                          {isWarningTag(tag) ? <ShieldAlert size={10} /> : <ShieldCheck size={10} />}
                          {tag}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  {/* Query columns with metadata */}
                  <div className="mt-5">
                    <div className="text-[11px] uppercase tracking-[0.14em] opacity-50 mb-3 flex items-center gap-1.5">
                      <Table2 size={12} />
                      {queryColumns.includes("*") ? "All Columns" : "Columns in Your Query"}
                    </div>
                    <div className="rounded-xl border overflow-hidden" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
                      <table className="w-full text-sm">
                        <thead>
                          <tr style={{ background: "rgba(255,255,255,0.04)" }}>
                            <th className="text-left px-4 py-2.5 text-[11px] uppercase tracking-wider opacity-60 font-medium">Column</th>
                            <th className="text-left px-4 py-2.5 text-[11px] uppercase tracking-wider opacity-60 font-medium">Type</th>
                            <th className="text-left px-4 py-2.5 text-[11px] uppercase tracking-wider opacity-60 font-medium">Description</th>
                            <th className="text-center px-4 py-2.5 text-[11px] uppercase tracking-wider opacity-60 font-medium">In Query</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(effectiveContext?.table?.columns ?? []).map((col) => {
                            const inQuery = queryColumns.includes("*") || queryColumns.some((qc) => qc.toLowerCase() === col.name.toLowerCase());
                            if (!queryColumns.includes("*") && !inQuery) { return null; }
                            return (
                              <tr
                                key={col.name}
                                className="transition-colors"
                                style={{
                                  borderTop: "1px solid rgba(255,255,255,0.06)",
                                  background: inQuery ? "rgba(34,197,94,0.04)" : "transparent",
                                }}
                              >
                                <td className="px-4 py-2.5 font-mono text-xs font-medium" style={{ color: inQuery ? "#86efac" : "#94a3b8" }}>
                                  {col.name}
                                </td>
                                <td className="px-4 py-2.5">
                                  <span
                                    className="inline-block rounded-md px-2 py-0.5 text-[11px] font-medium"
                                    style={{ background: "rgba(168,85,247,0.1)", color: "#c4b5fd" }}
                                  >
                                    {col.dataType}
                                  </span>
                                </td>
                                <td className="px-4 py-2.5 text-xs opacity-70 max-w-xs truncate">{col.description}</td>
                                <td className="px-4 py-2.5 text-center">
                                  {inQuery ? (
                                    <CheckCircle2 size={14} style={{ color: "#86efac" }} />
                                  ) : (
                                    <span className="opacity-20">—</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Quick navigation */}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveView("metadata")}
                      className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-all hover:scale-105 cursor-pointer"
                      style={{ borderColor: "rgba(255,255,255,0.15)", color: "#94a3b8" }}
                    >
                      <BookText size={10} />
                      Full Schema
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveView("lineage")}
                      className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-all hover:scale-105 cursor-pointer"
                      style={{ borderColor: "rgba(255,255,255,0.15)", color: "#94a3b8" }}
                    >
                      <Layers3 size={10} />
                      Lineage ({effectiveContext?.lineage?.upstreamNodes?.length ?? 0}↑ {effectiveContext?.lineage?.downstreamNodes?.length ?? 0}↓)
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveView("quality")}
                      className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-all hover:scale-105 cursor-pointer"
                      style={{ borderColor: "rgba(255,255,255,0.15)", color: "#94a3b8" }}
                    >
                      <ShieldCheck size={10} />
                      Quality ({effectiveContext?.quality?.passed ?? 0}/{effectiveContext?.quality?.total ?? 0})
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
        </div>
      </div>
    </div>
  );
}
