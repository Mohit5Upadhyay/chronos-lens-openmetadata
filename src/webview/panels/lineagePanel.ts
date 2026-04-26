import * as crypto from "node:crypto";
import * as path from "node:path";
import * as vscode from "vscode";
import { OpenMetadataClient } from "../../api/omClient";
import { getChronosSettings } from "../../config/settings";
import {
  OmColumn,
  OmDataModel,
  OmEntityReference,
  TableContextSummary,
  TableQualityResultSummary,
} from "../../types/openMetadata";

type WebviewViewMode = "overview" | "metadata" | "lineage" | "quality" | "workspace";

let pendingWorkspaceState: { sqlText: string; queryColumns: string[]; detectedTables: string[] } | null = null;

function nonce(): string {
  return crypto.randomBytes(16).toString("base64");
}

function findAssetFile(files: readonly vscode.Uri[], prefix: string, ext: string): vscode.Uri | undefined {
  return files.find((file) => {
    const name = path.basename(file.fsPath);
    return name.startsWith(prefix) && name.endsWith(ext);
  });
}

function serializeForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function normalizeUiBaseUrl(serverUrl: string): string {
  return serverUrl.replace(/\/api(?:\/v1)?\/?$/, "").replace(/\/+$/, "");
}

interface WebviewContextLinkSet {
  table: string | null;
  lineage: string | null;
  tests: string | null;
}

interface WebviewOwner {
  id: string | null;
  name: string;
  displayName: string;
  href: string | null;
}

interface WebviewColumn {
  name: string;
  dataType: string;
  description: string;
  tags: string[];
  depth: number;
  fullyQualifiedName: string;
}

interface WebviewDataModelColumn {
  name: string;
  description: string;
  dataType: string;
}

interface WebviewDataModel {
  modelType: string;
  description: string;
  sql: string;
  columns: WebviewDataModelColumn[];
}

interface WebviewTableContext {
  id: string | null;
  fullyQualifiedName: string;
  displayName: string;
  description: string;
  tableType: string;
  serviceType: string;
  entityStatus: string;
  href: string | null;
  tags: string[];
  owners: WebviewOwner[];
  columns: WebviewColumn[];
  dataModel: WebviewDataModel | null;
  testSuiteId: string | null;
  testSuiteDisplayName: string | null;
}

interface WebviewQualityResult {
  testCaseId: string;
  testCaseName: string;
  testCaseFullyQualifiedName: string;
  status: string;
  result: string;
  timestamp: number | null;
  entityLink: string | null;
  ownerName: string;
}

interface WebviewQualitySummary {
  status: "healthy" | "warning" | "critical" | "unknown";
  passed: number;
  failed: number;
  aborted: number;
  total: number;
  suiteId: string | null;
  suiteName: string | null;
  suiteDisplayName: string | null;
  recentResults: WebviewQualityResult[];
}

interface WebviewContextPayload {
  table: WebviewTableContext;
  lineage: TableContextSummary["lineage"];
  quality: WebviewQualitySummary;
  links: WebviewContextLinkSet;
  viewMode: WebviewViewMode;
  workspace?: {
    sqlText: string;
    queryColumns: string[];
    detectedTables: string[];
  };
}

function buildContextLinks(fqn: string): WebviewContextLinkSet {
  const uiBase = normalizeUiBaseUrl(getChronosSettings().serverUrl);
  const encodedFqn = encodeURIComponent(fqn);

  return {
    table: `${uiBase}/table/${encodedFqn}`,
    lineage: `${uiBase}/table/${encodedFqn}/lineage`,
    tests: `${uiBase}/table/${encodedFqn}/profiler`,
  };
}

function normalizeTagLabel(tagFQN?: string): string {
  return tagFQN?.split(".").pop()?.trim() || tagFQN?.trim() || "";
}

function mapOwners(owners: OmEntityReference[] = []): WebviewOwner[] {
  return owners.map((owner) => ({
    id: owner.id?.trim() || null,
    name: owner.name?.trim() || owner.displayName?.trim() || owner.id?.trim() || "Unknown owner",
    displayName: owner.displayName?.trim() || owner.name?.trim() || owner.id?.trim() || "Unknown owner",
    href: owner.href?.trim() || null,
  }));
}

function flattenColumns(columns: OmColumn[] = [], depth = 0): WebviewColumn[] {
  return columns.flatMap((column) => {
    const current: WebviewColumn = {
      name: column.name,
      dataType: column.dataTypeDisplay?.trim() || column.dataType?.trim() || "unknown",
      description: column.description?.trim() || "No description available",
      tags: (column.tags ?? []).map((tag) => normalizeTagLabel(tag.tagFQN)).filter((tag): tag is string => Boolean(tag)),
      depth,
      fullyQualifiedName: column.fullyQualifiedName?.trim() || column.name,
    };

    if (!column.children?.length) {
      return [current];
    }

    return [current, ...flattenColumns(column.children, depth + 1)];
  });
}

function mapDataModel(dataModel: OmDataModel | null | undefined): WebviewDataModel | null {
  if (!dataModel) {
    return null;
  }

  return {
    modelType: dataModel.modelType?.trim() || "Model",
    description: dataModel.description?.trim() || "No data model description available.",
    sql: dataModel.sql?.trim() || "",
    columns: (dataModel.columns ?? []).map((column) => ({
      name: column.name?.trim() || "Unnamed column",
      description: column.description?.trim() || "No description available",
      dataType: column.dataType?.trim() || "unknown",
    })),
  };
}

function mapQualityResults(results: TableQualityResultSummary[] = []): WebviewQualityResult[] {
  return results.map((result) => ({
    testCaseId: result.testCaseId,
    testCaseName: result.testCaseName,
    testCaseFullyQualifiedName: result.testCaseFullyQualifiedName,
    status: result.status,
    result: result.result,
    timestamp: result.timestamp,
    entityLink: result.entityLink,
    ownerName: result.ownerName,
  }));
}

function createEmptyContext(title: string, viewMode: WebviewViewMode): WebviewContextPayload {
  return {
    table: {
      id: null,
      fullyQualifiedName: "",
      displayName: title,
      description: "Open a SQL or dbt reference to inspect OpenMetadata context.",
      owners: [],
      tags: [],
      columns: [],
      tableType: "Table",
      serviceType: "Unknown",
      entityStatus: "Unknown",
      href: null,
      testSuiteId: null,
      testSuiteDisplayName: null,
      dataModel: null,
    },
    lineage: {
      tableId: "lens-home",
      upstreamNodes: [],
      downstreamNodes: [],
    },
    quality: {
      status: "unknown",
      passed: 0,
      failed: 0,
      aborted: 0,
      total: 0,
      suiteId: null,
      suiteName: null,
      suiteDisplayName: null,
      recentResults: [],
    },
    links: {
      table: null,
      lineage: null,
      tests: null,
    },
    viewMode,
  };
}

function convertContext(context: TableContextSummary, viewMode: WebviewViewMode): WebviewContextPayload {
  const ws = pendingWorkspaceState;
  if (viewMode === "workspace" && ws) {
    pendingWorkspaceState = null; // consume it
  }
  return {
    table: {
      id: context.table.id,
      fullyQualifiedName: context.table.fullyQualifiedName,
      displayName: context.table.displayName,
      description: context.table.description,
      tableType: context.table.tableType,
      serviceType: context.table.serviceType,
      entityStatus: context.table.entityStatus,
      href: context.table.href,
      tags: [...context.table.tags],
      owners: mapOwners(context.table.owners),
      columns: flattenColumns(context.table.columns),
      dataModel: mapDataModel(context.table.dataModel),
      testSuiteId: context.table.testSuiteId,
      testSuiteDisplayName: context.table.testSuiteDisplayName,
    },
    lineage: {
      ...context.lineage,
      tableId: context.table.id,
      tableFqn: context.table.fullyQualifiedName,
      tableTags: [...context.table.tags],
    },
    quality: {
      status: context.quality.status,
      passed: context.quality.passed,
      failed: context.quality.failed,
      aborted: context.quality.aborted,
      total: context.quality.total,
      suiteId: context.quality.suiteId,
      suiteName: context.quality.suiteName,
      suiteDisplayName: context.quality.suiteDisplayName,
      recentResults: mapQualityResults(context.quality.recentResults),
    },
    links: buildContextLinks(context.table.fullyQualifiedName),
    freshness: context.freshness ?? { lastUpdated: null, pipelineName: null, pipelineStatus: null },
    viewMode,
    workspace: viewMode === "workspace" && ws ? ws : undefined,
  };
}

async function resolveContext(
  client: OpenMetadataClient,
  tableId?: string,
  tableFqn?: string,
  viewMode: WebviewViewMode = "overview"
): Promise<WebviewContextPayload | null> {
  // Case 1: A specific table was requested — always try the live server
  if (tableId && tableId !== "lens-home" && tableFqn) {
    const context = await client.getTableContextByName(tableFqn);
    if (context) {
      return convertContext(context, viewMode);
    }
    // FQN didn't match — try by ID
    const contextById = await client.getTableContextById(tableId);
    if (contextById) {
      return convertContext(contextById, viewMode);
    }
  }

  // Case 2: Only a FQN was provided (sidebar commands)
  if (tableFqn && tableFqn !== "Lens" && tableFqn !== "Home") {
    const context = await client.getTableContextByName(tableFqn);
    if (context) {
      return convertContext(context, viewMode);
    }
  }

  // Case 3: No specific table or lens-home — fetch the first real table from OM
  const fallbackContext = await client.getFirstAvailableTableContext();
  if (fallbackContext) {
    return convertContext(fallbackContext, viewMode);
  }

  // No data available - return null to show empty state
  return null;
}

let currentPanel: vscode.WebviewPanel | undefined;

export async function showLineagePanel(
  context: vscode.ExtensionContext,
  client: OpenMetadataClient,
  tableId: string,
  tableFqn?: string,
  viewMode: WebviewViewMode = "overview"
): Promise<void> {
  const payload = await resolveContext(client, tableId, tableFqn, viewMode);
  
  if (!payload) {
    vscode.window.showWarningMessage(
      "Chronos-Lens: No data available. Please check your OpenMetadata connection."
    );
    return;
  }
  
  const assetsDir = vscode.Uri.joinPath(context.extensionUri, "dist-webview", "assets");
  const files = await vscode.workspace.fs.readDirectory(assetsDir).then((entries) =>
    entries
      .filter(([, fileType]) => fileType === vscode.FileType.File)
      .map(([name]) => vscode.Uri.joinPath(assetsDir, name))
  );
  const script = findAssetFile(files, "index-", ".js");
  const style = findAssetFile(files, "index-", ".css");
  if (!script || !style) {
    vscode.window.showWarningMessage("Chronos-Lens: Webview bundle not found. Run npm run build:webview.");
    return;
  }

  // Dispose old panel to prevent freeze
  if (currentPanel) {
    currentPanel.dispose();
    currentPanel = undefined;
  }

  // Create fresh panel
  currentPanel = vscode.window.createWebviewPanel(
    "chronosLineage",
    `Chronos: ${tableFqn ?? "Lens"}`,
    vscode.ViewColumn.Beside,
    {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, "dist-webview")],
    }
  );

  currentPanel.onDidDispose(() => {
    currentPanel = undefined;
  });

  // Handle messages from the webview
  currentPanel.webview.onDidReceiveMessage(async (message: any) => {
    if (message.type === "runTests") {
      await vscode.commands.executeCommand("chronosLens.runTests");
    } else if (message.type === "resolveTable" && message.tableName) {
      // Store workspace state so it persists across panel reloads
      if (message.sqlText) {
        pendingWorkspaceState = {
          sqlText: message.sqlText,
          queryColumns: message.queryColumns || [],
          detectedTables: message.detectedTables || [],
        };
      }
      // Resolve table from SQL workspace — stay on workspace view
      vscode.commands.executeCommand("chronosLens.showContextForTable", message.tableName, message.viewMode || "workspace");
    } else if (message.type === "resolveTableInPlace" && message.tableName) {
      // Resolve table WITHOUT reloading the panel — send data back to the webview
      try {
        const tableContext = await client.getTableContextByName(message.tableName);
        if (tableContext) {
          const resolved = convertContext(tableContext, "workspace");
          currentPanel?.webview.postMessage({
            type: "resolvedContext",
            context: resolved,
          });
        } else {
          currentPanel?.webview.postMessage({
            type: "resolvedContext",
            context: null,
            error: "Table not found in OpenMetadata",
          });
        }
      } catch (err) {
        currentPanel?.webview.postMessage({
          type: "resolvedContext",
          context: null,
          error: String(err),
        });
      }
    }
  });

  const scriptUri = currentPanel.webview.asWebviewUri(script);
  const styleUri = currentPanel.webview.asWebviewUri(style);
  const scriptNonce = nonce();

  currentPanel.webview.html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'none'; img-src ${currentPanel.webview.cspSource} data:; style-src ${currentPanel.webview.cspSource}; script-src 'nonce-${scriptNonce}';"
    />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="stylesheet" href="${styleUri}" />
    <title>Chronos Lineage</title>
  </head>
  <body>
    <div id="root"></div>
    <script nonce="${scriptNonce}">
      window.__CHRONOS_CONTEXT__ = ${serializeForScript(payload)};
      window.__CHRONOS_LINEAGE__ = ${serializeForScript(payload.lineage)};
      window.__vscode = acquireVsCodeApi();
    </script>
    <script type="module" nonce="${scriptNonce}" src="${scriptUri}"></script>
  </body>
</html>`;
}
