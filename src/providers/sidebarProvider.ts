import * as vscode from "vscode";
import { TableContextSummary } from "../types/openMetadata";

export type SidebarConnectionState = "checking" | "connected" | "offline";
export type SidebarReferenceSource = "cursor" | "document" | "none";

export interface SidebarLiveContext {
  reference: string | null;
  source: SidebarReferenceSource;
  summary: TableContextSummary | null;
  loading: boolean;
  lastRefreshedAt: number | null;
}

interface SidebarState {
  connectionState: SidebarConnectionState;
  liveContext: SidebarLiveContext;
}

type SidebarNodeKind = "section" | "action" | "status";

interface SidebarNode {
  id: string;
  kind: SidebarNodeKind;
  label: string;
  description?: string;
  icon: string;
  command?: vscode.Command;
  children?: SidebarNode[];
  expanded?: boolean;
  contextValue?: string;
}

function createSection(
  id: string,
  label: string,
  description: string,
  icon: string,
  children: SidebarNode[],
  expanded = false
): SidebarNode {
  return {
    id,
    kind: "section",
    label,
    description,
    icon,
    children,
    expanded,
    contextValue: "chronos.section",
  };
}

function createAction(
  id: string,
  label: string,
  description: string,
  icon: string,
  command: vscode.Command
): SidebarNode {
  return {
    id,
    kind: "action",
    label,
    description,
    icon,
    command,
    contextValue: "chronos.action",
  };
}

function createStatus(id: string, label: string, description: string, icon: string): SidebarNode {
  return {
    id,
    kind: "status",
    label,
    description,
    icon,
    contextValue: "chronos.status",
  };
}

function qualityLabel(status: TableContextSummary["quality"]["status"]): string {
  switch (status) {
    case "healthy":
      return "Healthy";
    case "warning":
      return "Warning";
    case "critical":
      return "Critical";
    default:
      return "Unknown";
  }
}

function qualityIcon(status: TableContextSummary["quality"]["status"]): string {
  switch (status) {
    case "healthy":
      return "check-all";
    case "warning":
      return "warning";
    case "critical":
      return "error";
    default:
      return "question";
  }
}

function connectionIcon(state: SidebarConnectionState): string {
  switch (state) {
    case "connected":
      return "plug";
    case "offline":
      return "debug-disconnect";
    default:
      return "sync";
  }
}

function connectionLabel(state: SidebarConnectionState): string {
  switch (state) {
    case "connected":
      return "Connected";
    case "offline":
      return "Offline";
    default:
      return "Checking";
  }
}

function formatLastRefreshed(timestamp: number | null): string {
  if (!timestamp) {
    return "Not refreshed yet";
  }

  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return "Recently refreshed";
  }

  return `Updated ${date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
}

export class ChronosSidebarProvider implements vscode.TreeDataProvider<SidebarNode> {
  private readonly onDidChangeTreeDataEmitter = new vscode.EventEmitter<SidebarNode | undefined | void>();
  private state: SidebarState = {
    connectionState: "checking",
    liveContext: {
      reference: null,
      source: "none",
      summary: null,
      loading: false,
      lastRefreshedAt: null,
    },
  };

  public readonly onDidChangeTreeData = this.onDidChangeTreeDataEmitter.event;

  public getLiveContext(): SidebarLiveContext {
    return this.state.liveContext;
  }

  public getConnectionState(): SidebarConnectionState {
    return this.state.connectionState;
  }

  public setConnectionState(connectionState: SidebarConnectionState): void {
    if (this.state.connectionState === connectionState) {
      return;
    }

    this.state = {
      ...this.state,
      connectionState,
    };
    this.refresh();
  }

  public setLiveContext(liveContext: SidebarLiveContext): void {
    this.state = {
      ...this.state,
      liveContext,
    };
    this.refresh();
  }

  public getTreeItem(element: SidebarNode): vscode.TreeItem {
    const collapsibleState =
      element.kind === "section"
        ? element.expanded
          ? vscode.TreeItemCollapsibleState.Expanded
          : vscode.TreeItemCollapsibleState.Collapsed
        : vscode.TreeItemCollapsibleState.None;

    const treeItem = new vscode.TreeItem(element.label, collapsibleState);
    treeItem.id = element.id;
    treeItem.description = element.description;
    treeItem.tooltip = element.description ? `${element.label}\n${element.description}` : element.label;
    treeItem.iconPath = new vscode.ThemeIcon(element.icon);
    treeItem.contextValue = element.contextValue;

    if (element.command) {
      treeItem.command = element.command;
    }

    return treeItem;
  }

  public getChildren(element?: SidebarNode): SidebarNode[] {
    if (!element) {
      return this.buildRootSections();
    }

    return element.children ?? [];
  }

  public refresh(): void {
    this.onDidChangeTreeDataEmitter.fire();
  }

  private buildRootSections(): SidebarNode[] {
    return [this.buildLiveSection(), this.buildExploreSection(), this.buildSystemSection()];
  }

  private buildLiveSection(): SidebarNode {
    const { liveContext } = this.state;
    const summary = liveContext.summary;

    if (liveContext.loading) {
      return createSection(
        "section-live-context",
        "Current File",
        "Resolving the active SQL or dbt reference",
        "sync",
        [
          createStatus(
            "live-loading",
            "Loading OpenMetadata context",
            liveContext.reference ? `Scanning ${liveContext.reference}` : "Waiting for a table reference in the current file",
            "sync"
          ),
          createAction(
            "live-refresh",
            "Refresh Current File",
            "Re-run context resolution for the active editor",
            "refresh",
            {
              command: "chronosLens.refreshNavigation",
              title: "Refresh Chronos-Lens navigation",
            }
          ),
        ],
        true
      );
    }

    if (!liveContext.reference) {
      return createSection(
        "section-live-context",
        "Current File",
        "Live context follows your cursor in SQL and dbt files",
        "file-code",
        [
          createStatus(
            "live-empty",
            "No active reference",
            "Open a SQL or dbt model to load OpenMetadata context in real time",
            "info"
          ),
          createAction(
            "live-show-current",
            "Resolve Current File",
            "Find the active table reference and open the context dashboard",
            "search",
            {
              command: "chronosLens.showCurrentContext",
              title: "Show current OpenMetadata context",
            }
          ),
        ],
        true
      );
    }

    if (!summary) {
      return createSection(
        "section-live-context",
        "Current File",
        `Reference detected: ${liveContext.reference}`,
        "file-code",
        [
          createStatus(
            "live-unresolved",
            liveContext.reference,
            "OpenMetadata did not return a match yet. Use refresh or adjust the reference.",
            "question"
          ),
          createAction(
            "live-refresh",
            "Refresh Current File",
            "Retry resolving the current file against OpenMetadata",
            "refresh",
            {
              command: "chronosLens.refreshNavigation",
              title: "Refresh Chronos-Lens navigation",
            }
          ),
          createAction(
            "live-show-current",
            "Open Context Dashboard",
            "Open the current file context panel",
            "layout",
            {
              command: "chronosLens.showCurrentContext",
              title: "Show current OpenMetadata context",
            }
          ),
        ],
        true
      );
    }

    const upstreamCount = summary.lineage.upstreamNodes.length;
    const downstreamCount = summary.lineage.downstreamNodes.length;
    const qualityStatus = qualityLabel(summary.quality.status);

    return createSection(
      "section-live-context",
      "Current File",
      `Resolved from ${liveContext.source}${liveContext.source === "none" ? "" : " in real time"}`,
      "database",
      [
        createStatus(
          "live-reference",
          summary.table.displayName,
          summary.table.fullyQualifiedName,
          "database"
        ),
        createStatus(
          "live-owner",
          "Owner",
          summary.table.ownerDisplayName,
          "person"
        ),
        createStatus(
          "live-lineage",
          "Lineage",
          `${upstreamCount} upstream • ${downstreamCount} downstream`,
          "graph"
        ),
        createStatus(
          "live-quality",
          "Quality",
          `${qualityStatus} • ${summary.quality.failed} failing test${summary.quality.failed === 1 ? "" : "s"}`,
          qualityIcon(summary.quality.status)
        ),
        createStatus(
          "live-refreshed",
          "Last refreshed",
          formatLastRefreshed(liveContext.lastRefreshedAt),
          "clock"
        ),
        createAction(
          "live-open-current",
          "Open Current Context",
          "Open the full OpenMetadata context dashboard for this entity",
          "layout",
          {
            command: "chronosLens.showCurrentContext",
            title: "Show current OpenMetadata context",
          }
        ),
        createAction(
          "live-open-dashboard",
          "Open Context Dashboard",
          "See metadata, lineage, quality, and ownership in one view",
          "dashboard",
          {
            command: "chronosLens.openLens",
            title: "Open Chronos-Lens dashboard",
          }
        ),
      ],
      true
    );
  }

  private buildExploreSection(): SidebarNode {
    return createSection(
      "section-explore",
      "Insights",
      "Quick access to the main Chronos-Lens workflows",
      "layers-active",
      [
        createAction(
          "explore-overview",
          "Overview",
          "Full dashboard with metadata, lineage, and quality at a glance",
          "layout",
          {
            command: "chronosLens.showContext",
            title: "Show full overview dashboard",
          }
        ),
        createAction(
          "explore-metadata",
          "Metadata & Columns",
          "Table descriptions, column types, tags, and owner info",
          "symbol-field",
          {
            command: "chronosLens.showMetadata",
            title: "Show metadata and columns",
          }
        ),
        createAction(
          "explore-lineage",
          "Lineage Graph",
          "Interactive upstream and downstream dependency graph",
          "git-merge",
          {
            command: "chronosLens.showLineage",
            title: "Show OpenMetadata lineage",
          }
        ),
        createAction(
          "explore-quality",
          "Quality & Tests",
          "Data quality status and recent test results",
          "beaker",
          {
            command: "chronosLens.showQuality",
            title: "Show quality test results",
          }
        ),
        createAction(
          "explore-workspace",
          "SQL Workspace",
          "Write SQL queries and inspect tables",
          "terminal",
          {
            command: "chronosLens.showWorkspace",
            title: "Open SQL Workspace",
          }
        ),
        createAction(
          "explore-refresh",
          "Refresh Navigation",
          "Re-resolve the live file context and update the sidebar",
          "refresh",
          {
            command: "chronosLens.refreshNavigation",
            title: "Refresh Chronos-Lens navigation",
          }
        ),
      ],
      true
    );
  }

  private buildSystemSection(): SidebarNode {
    const { connectionState } = this.state;
    return createSection(
      "section-system",
      "System",
      "Connection state and configuration",
      "gear",
      [
        createStatus(
          "system-connection",
          `Connection: ${connectionLabel(connectionState)}`,
          connectionState === "connected"
            ? "OpenMetadata is reachable"
            : connectionState === "offline"
              ? "OpenMetadata is unreachable. Check the server URL and token."
              : "Testing connectivity...",
          connectionIcon(connectionState)
        ),
        createAction(
          "system-check-connection",
          "Check Connection",
          "Verify the OpenMetadata server URL and JWT token",
          "plug",
          {
            command: "chronosLens.checkConnection",
            title: "Check OpenMetadata connection",
          }
        ),
        createAction(
          "system-settings",
          "Open Settings",
          "Jump to Chronos-Lens configuration",
          "settings-gear",
          {
            command: "workbench.action.openSettings",
            title: "Open Chronos-Lens settings",
            arguments: ["chronosLens"],
          }
        ),
      ],
      false
    );
  }
}
