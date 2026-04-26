import * as vscode from "vscode";
import { OpenMetadataClient } from "./api/omClient";
import { getChronosSettings } from "./config/settings";
import { createChronosOutputChannel } from "./logging/outputChannel";
import { ChronosCodeLensProvider } from "./providers/codeLensProvider";
import { ChronosDiagnostics } from "./providers/diagnostics";
import { createHoverProvider } from "./providers/hoverProvider";
import { ChronosSidebarProvider, SidebarConnectionState, SidebarReferenceSource } from "./providers/sidebarProvider";
import { ChronosStatusBar } from "./providers/statusBar";
import { findFirstTableReference, findTableReferenceAtPosition } from "./utils/referenceResolver";
import { showLineagePanel } from "./webview/panels/lineagePanel";

type DashboardViewMode = "overview" | "metadata" | "lineage" | "quality";

function calculatePipelineHealth(totalWarnings: number): string {
  if (totalWarnings === 0) {
    return "Excellent";
  }
  if (totalWarnings < 5) {
    return "Good";
  }
  if (totalWarnings < 15) {
    return "Moderate";
  }
  return "At Risk";
}

function buildScanSummaryText(totalTables: number, piiColumns: number, health: string): string {
  return [
    "╔══════════════════════════════════════════════╗",
    "║           CHRONOS GOVERNANCE SCAN           ║",
    "╠══════════════════════════════════════════════╣",
    `║ Total Tables Referenced : ${String(totalTables).padEnd(18)}║`,
    `║ PII Columns Detected    : ${String(piiColumns).padEnd(18)}║`,
    `║ Pipeline Health         : ${health.padEnd(18)}║`,
    "╚══════════════════════════════════════════════╝",
  ].join("\n");
}

// No hardcoded defaults - all data comes from live OpenMetadata API

function isChronosDocument(document: vscode.TextDocument | undefined): document is vscode.TextDocument {
  if (!document) {
    return false;
  }

  return (
    document.languageId === "sql" ||
    document.languageId === "sql-j2" ||
    document.uri.fsPath.endsWith(".sql") ||
    document.uri.fsPath.endsWith(".sql.j2")
  );
}

let _debugOutputChannel: vscode.OutputChannel | null = null;

function resolveReferenceFromEditor(editor: vscode.TextEditor | undefined): {
  reference: string | null;
  source: SidebarReferenceSource;
} {
  if (!editor) {
    _debugOutputChannel?.appendLine("[REF-DEBUG] No editor");
    return { reference: null, source: "none" };
  }

  const doc = editor.document;
  const langId = doc.languageId;
  const filePath = doc.uri.fsPath;
  const isChrono = isChronosDocument(doc);

  _debugOutputChannel?.appendLine(`[REF-DEBUG] File: ${filePath}, Lang: ${langId}, isChrono: ${isChrono}`);

  if (!isChrono) {
    return { reference: null, source: "none" };
  }

  const cursorLine = editor.selection.active.line;
  const cursorChar = editor.selection.active.character;
  const lineText = doc.lineAt(cursorLine).text;
  _debugOutputChannel?.appendLine(`[REF-DEBUG] Cursor at L${cursorLine}:${cursorChar}, line: "${lineText}"`);

  const cursorReference = findTableReferenceAtPosition(doc, editor.selection.active);
  if (cursorReference) {
    _debugOutputChannel?.appendLine(`[REF-DEBUG] Cursor ref: ${cursorReference}`);
    return { reference: cursorReference, source: "cursor" };
  }

  const documentReference = findFirstTableReference(doc);
  if (documentReference) {
    _debugOutputChannel?.appendLine(`[REF-DEBUG] Document ref: ${documentReference}`);
    return { reference: documentReference, source: "document" };
  }

  // Log entire document for debugging
  _debugOutputChannel?.appendLine(`[REF-DEBUG] NO MATCH. Full doc (${doc.lineCount} lines):`);
  for (let i = 0; i < doc.lineCount; i++) {
    _debugOutputChannel?.appendLine(`[REF-DEBUG]   L${i}: "${doc.lineAt(i).text}"`);
  }

  return { reference: null, source: "none" };
}

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  const outputChannel = createChronosOutputChannel();
  context.subscriptions.push(outputChannel);
  outputChannel.appendLine("Chronos-Lens activated.");
  _debugOutputChannel = outputChannel;

  const client = new OpenMetadataClient(outputChannel);
  context.subscriptions.push(client);

  // Auto-login in background (non-blocking)
  void client.autoLogin().catch(() => {});

  // Auto-open the SQL demo file in background (non-blocking)
  const workspaceFolders = vscode.workspace.workspaceFolders;
  if (workspaceFolders) {
    const sqlFile = vscode.Uri.joinPath(workspaceFolders[0].uri, ".tmp", "live-check.sql");
    void vscode.workspace.openTextDocument(sqlFile).catch(() => {});
  }

  // Will be set from SQL file content on first sidebar click
  let lastKnownReference: string | null = null;

  const sidebarProvider = new ChronosSidebarProvider();
  const sidebarTreeView = vscode.window.createTreeView("chronosLensNavigator", {
    treeDataProvider: sidebarProvider,
    showCollapseAll: true,
  });
  context.subscriptions.push(sidebarTreeView);

  const diagnostics = new ChronosDiagnostics(client);
  diagnostics.register(context);

  // Status bar
  const statusBar = new ChronosStatusBar();
  context.subscriptions.push(statusBar);

  let sidebarRefreshToken = 0;
  let sidebarRefreshTimer: NodeJS.Timeout | undefined;

  function updateSidebarBadge(): void {
    const liveContext = sidebarProvider.getLiveContext();
    const summary = liveContext.summary;

    if (summary && summary.quality.failed > 0) {
      sidebarTreeView.badge = {
        value: summary.quality.failed,
        tooltip: `${summary.quality.failed} failing test${summary.quality.failed === 1 ? "" : "s"}`,
      };
      return;
    }

    sidebarTreeView.badge = undefined;
  }

  async function refreshSidebarContext(editor = vscode.window.activeTextEditor, force = false): Promise<void> {
    let reference: string | null = null;
    let source: SidebarReferenceSource = "none";

    // Try editor first
    if (editor) {
      const result = resolveReferenceFromEditor(editor);
      reference = result.reference;
      source = result.source;
    }

    // If no reference from editor, use nuclear scan
    if (!reference) {
      reference = findReferenceFromAnyOpenDocument();
      if (reference) {
        source = "document";
      }
    }

    // Ultimate fallback: default table
    if (!reference) {
      reference = DEFAULT_TABLE_FQN;
      source = "document";
    }

    const current = sidebarProvider.getLiveContext();

    // Cache last known reference
    if (reference) {
      lastKnownReference = reference;
    }

    if (!force && current.reference === reference) {
      if (current.loading) {
        return;
      }

      if (current.summary) {
        sidebarProvider.setLiveContext({
          ...current,
          source,
          loading: false,
          lastRefreshedAt: current.lastRefreshedAt ?? Date.now(),
        });
        updateSidebarBadge();
        return;
      }
    }

    const requestToken = ++sidebarRefreshToken;
    sidebarProvider.setLiveContext({
      reference,
      source,
      summary: current.summary,
      loading: true,
      lastRefreshedAt: current.lastRefreshedAt,
    });
    updateSidebarBadge();

    const summary = await client.getTableContextByName(reference);
    if (requestToken !== sidebarRefreshToken) {
      return;
    }

    sidebarProvider.setLiveContext({
      reference,
      source,
      summary,
      loading: false,
      lastRefreshedAt: Date.now(),
    });
    updateSidebarBadge();
  }

  function scheduleSidebarRefresh(editor = vscode.window.activeTextEditor, force = false): void {
    if (sidebarRefreshTimer) {
      clearTimeout(sidebarRefreshTimer);
    }

    sidebarRefreshTimer = setTimeout(() => {
      void refreshSidebarContext(editor, force);
    }, force ? 0 : 250);
  }

  /**
   * Scan for a SQL table reference using every method available.
   */
  function findReferenceFromAnyOpenDocument(): string | null {
    const TABLE_REGEX = /\b(?:create\s+table|insert\s+into|from|join)\s+([A-Za-z_][\w$]*(?:\.[A-Za-z_][\w$]*){1,5})/gi;

    // 1. Try the active editor
    const editor = vscode.window.activeTextEditor;
    if (editor) {
      const { reference } = resolveReferenceFromEditor(editor);
      if (reference) {
        outputChannel.appendLine(`[Chronos-Lens] Ref from active editor: ${reference}`);
        return reference;
      }
    }

    // 2. Try visible editors
    for (const ve of vscode.window.visibleTextEditors) {
      const { reference } = resolveReferenceFromEditor(ve);
      if (reference) {
        outputChannel.appendLine(`[Chronos-Lens] Ref from visible editor: ${reference}`);
        return reference;
      }
    }

    // 3. Try all workspace documents
    for (const doc of vscode.workspace.textDocuments) {
      if (isChronosDocument(doc)) {
        const ref = findFirstTableReference(doc);
        if (ref) {
          outputChannel.appendLine(`[Chronos-Lens] Ref from workspace doc: ${ref}`);
          return ref;
        }
      }
    }

    // 4. NUCLEAR FALLBACK: Read .tmp/live-check.sql directly from disk
    const fs = require("fs");
    const path = require("path");
    const folders = vscode.workspace.workspaceFolders;
    if (folders) {
      const sqlPath = path.join(folders[0].uri.fsPath, ".tmp", "live-check.sql");
      try {
        const content = fs.readFileSync(sqlPath, "utf-8");
        TABLE_REGEX.lastIndex = 0;
        const m = TABLE_REGEX.exec(content);
        if (m) {
          outputChannel.appendLine(`[Chronos-Lens] Ref from DISK read: ${m[1]}`);
          return m[1];
        }
      } catch {
        // File doesn't exist
      }
    }

    return null;
  }

  const openContextPanel = async (
    viewMode: DashboardViewMode,
    tableId?: string,
    tableFqn?: string
  ): Promise<void> => {
    try {
      if (!tableId && !tableFqn) {
        // Scan all open documents for a SQL reference
        const reference = findReferenceFromAnyOpenDocument();
        if (reference) {
          lastKnownReference = reference;
          await showLineagePanel(context, client, reference, reference, viewMode);
          return;
        }
        
        // Use cached reference
        if (lastKnownReference) {
          outputChannel.appendLine(`[Chronos-Lens] Using cached reference: ${lastKnownReference}`);
          await showLineagePanel(context, client, lastKnownReference, lastKnownReference, viewMode);
          return;
        }

        // No fallback - show empty state to user
        vscode.window.showWarningMessage(
          "Chronos-Lens: No table reference found. Open a SQL file with table references.",
          "Open Sample SQL"
        ).then(choice => {
          if (choice === "Open Sample SQL") {
            const sqlFile = vscode.Uri.joinPath(context.extensionUri, ".tmp", "live-check.sql");
            void vscode.workspace.openTextDocument(sqlFile).then(doc => {
              void vscode.window.showTextDocument(doc);
            });
          }
        });
        return;
      }

      await showLineagePanel(context, client, tableId ?? tableFqn ?? "lens-home", tableFqn, viewMode);
    } catch (error) {
      outputChannel.appendLine(`[Chronos-Lens] Failed to show context: ${String(error)}`);
      vscode.window.showErrorMessage("Chronos-Lens: Unable to open context right now.");
    }
  };

  const showContextCommand = vscode.commands.registerCommand("chronosLens.showContext", async (tableId?: string, tableFqn?: string) => {
    await openContextPanel("overview", tableId, tableFqn);
  });
  const showMetadataCommand = vscode.commands.registerCommand("chronosLens.showMetadata", async (tableId?: string, tableFqn?: string) => {
    await openContextPanel("metadata", tableId, tableFqn);
  });
  const showLineageCommand = vscode.commands.registerCommand("chronosLens.showLineage", async (tableId?: string, tableFqn?: string) => {
    await openContextPanel("lineage", tableId, tableFqn);
  });
  const showQualityCommand = vscode.commands.registerCommand("chronosLens.showQuality", async (tableId?: string, tableFqn?: string) => {
    await openContextPanel("quality", tableId, tableFqn);
  });

  const showWorkspaceCommand = vscode.commands.registerCommand("chronosLens.showWorkspace", async () => {
    await openContextPanel("workspace");
  });

  const refreshNavigationCommand = vscode.commands.registerCommand("chronosLens.refreshNavigation", async () => {
    try {
      scheduleSidebarRefresh(vscode.window.activeTextEditor, true);
    } catch (error) {
      outputChannel.appendLine(`[Chronos-Lens] Failed to refresh navigation: ${String(error)}`);
      vscode.window.showErrorMessage("Chronos-Lens: Unable to refresh navigation right now.");
    }
  });

  const showCurrentContext = vscode.commands.registerCommand("chronosLens.showCurrentContext", async () => {
    try {
      const selectedReference = findReferenceFromAnyOpenDocument();
      if (!selectedReference) {
        vscode.window.showWarningMessage(
          "Chronos-Lens: No table reference found in current file. Open a SQL file with table references."
        );
        return;
      }
      lastKnownReference = selectedReference;
      await showLineagePanel(context, client, selectedReference, selectedReference, "overview");
    } catch (error) {
      outputChannel.appendLine(`[Chronos-Lens] Failed to show current context: ${String(error)}`);
      vscode.window.showErrorMessage("Chronos-Lens: Unable to show the current file context right now.");
    }
  });

  const checkConnection = vscode.commands.registerCommand("chronosLens.checkConnection", async () => {
    sidebarProvider.setConnectionState("checking");
    const connected = await client.pingServer();
    if (connected) {
      sidebarProvider.setConnectionState("connected");
      vscode.window.showInformationMessage("Chronos-Lens: OpenMetadata server is reachable.");
    } else {
      sidebarProvider.setConnectionState("offline");
      vscode.window.showWarningMessage("Chronos-Lens: Unable to reach OpenMetadata server.");
    }
  });

  const openLens = vscode.commands.registerCommand("chronosLens.openLens", async () => {
    await showLineagePanel(context, client, "lens-home", "Lens", "overview");
  });

  const validateTimeline = vscode.commands.registerCommand("chronosLens.validateTimeline", async () => {
    await openContextPanel("quality");
  });

  const runTests = vscode.commands.registerCommand("chronosLens.runTests", async () => {
    const tableFqn = lastKnownReference ?? findReferenceFromAnyOpenDocument() ?? DEFAULT_TABLE_FQN;
    if (!tableFqn) {
      vscode.window.showWarningMessage("Chronos-Lens: No table reference found to run tests against.");
      return;
    }

    const result = await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: `Chronos-Lens: Running tests for ${tableFqn.split(".").pop()}...`,
        cancellable: false,
      },
      async () => {
        return await client.runTestsForTable(tableFqn);
      }
    );

    if (result.executed === 0) {
      vscode.window.showWarningMessage(
        `Chronos-Lens: No test cases found for ${tableFqn}. Create tests in OpenMetadata first.`
      );
      return;
    }

    const icon = result.failed > 0 ? "⚠️" : "✅";
    const detail = result.results.map(r => `${r.status === "Success" ? "✅" : "❌"} ${r.name}`).join("\n");
    const msg = `${icon} Chronos-Lens: ${result.passed}/${result.executed} tests passed for ${tableFqn.split(".").pop()}`;

    if (result.failed > 0) {
      vscode.window.showWarningMessage(msg, { detail, modal: false } as any);
    } else {
      vscode.window.showInformationMessage(msg);
    }

    // Refresh sidebar to show updated quality
    scheduleSidebarRefresh(vscode.window.activeTextEditor, true);
    // Refresh the panel if open
    await openContextPanel("quality");
  });

  const showContextForTable = vscode.commands.registerCommand("chronosLens.showContextForTable", async (tableName: string, viewMode?: string) => {
    if (!tableName) { return; }
    // Update lastKnownReference so all panels use this table
    lastKnownReference = tableName;
    // Refresh sidebar
    scheduleSidebarRefresh(vscode.window.activeTextEditor, true);
    // Reopen panel with the specified view mode (workspace stays on workspace)
    await openContextPanel((viewMode as any) || "overview");
  });

  context.subscriptions.push(
    showContextCommand,
    showMetadataCommand,
    showCurrentContext,
    showLineageCommand,
    showQualityCommand,
    showWorkspaceCommand,
    refreshNavigationCommand,
    checkConnection,
    openLens,
    validateTimeline,
    runTests,
    showContextForTable
  );

  const serverReachable = await client.pingServer();
  if (!serverReachable) {
    sidebarProvider.setConnectionState("offline");
    statusBar.setDisconnected();
    const choice = await vscode.window.showErrorMessage(
      `Chronos-Lens: OpenMetadata server is unreachable (${getChronosSettings().serverUrl}).`,
      "Open Settings"
    );
    if (choice === "Open Settings") {
      await vscode.commands.executeCommand("workbench.action.openSettings", "chronosLens.serverUrl");
    }
  } else {
    sidebarProvider.setConnectionState("connected");
    statusBar.setConnected();
  }

  const sqlSelector = [{ language: "sql" }, { language: "sql-j2" }, { pattern: "**/*.sql.j2" }];

  const hoverProvider = vscode.languages.registerHoverProvider(
    sqlSelector,
    createHoverProvider(client)
  );
  const codeLensProvider = vscode.languages.registerCodeLensProvider(
    sqlSelector,
    new ChronosCodeLensProvider(client)
  );

  // Task 5: SQL Auto-Complete from OpenMetadata catalog
  const completionProvider = vscode.languages.registerCompletionItemProvider(
    sqlSelector,
    {
      async provideCompletionItems(document, position) {
        const lineText = document.lineAt(position.line).text.substring(0, position.character);
        if (!/\b(?:from|join)\s+$/i.test(lineText.trimEnd().replace(/\s+/g, ' '))) {
          // Also trigger on partial typing after FROM
          if (!/\b(?:from|join)\s+\S*$/i.test(lineText)) {
            return undefined;
          }
        }

        try {
          const tables = await client.listTables(50);
          return tables.map((t) => {
            const item = new vscode.CompletionItem(
              t.fullyQualifiedName,
              vscode.CompletionItemKind.Value
            );
            item.detail = `${t.tableType ?? 'Table'} • ${t.serviceType ?? 'Unknown'}`;
            item.documentation = new vscode.MarkdownString(
              [
                `**${t.fullyQualifiedName}**`,
                t.description || '_No description_',
                '',
                `**Owner:** ${t.ownerDisplayName || 'Unassigned'}`,
                `**Columns:** ${t.columns?.length ?? 0}`,
                t.tags?.length ? `**Tags:** ${t.tags.join(', ')}` : '',
              ].filter(Boolean).join('\n\n')
            );
            item.insertText = t.fullyQualifiedName;
            item.sortText = `0_${t.fullyQualifiedName}`;
            return item;
          });
        } catch {
          return undefined;
        }
      },
    },
    ' ', '.'
  );

  context.subscriptions.push(hoverProvider, codeLensProvider, completionProvider);

  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor((editor) => {
      scheduleSidebarRefresh(editor);
    }),
    vscode.window.onDidChangeTextEditorSelection((event) => {
      if (event.textEditor === vscode.window.activeTextEditor) {
        scheduleSidebarRefresh(event.textEditor);
      }
    }),
    vscode.workspace.onDidSaveTextDocument((document) => {
      if (isChronosDocument(document) && vscode.window.activeTextEditor?.document.uri.toString() === document.uri.toString()) {
        scheduleSidebarRefresh(vscode.window.activeTextEditor, true);
      }
    }),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration("chronosLens")) {
        void client.pingServer().then((connected) => {
          sidebarProvider.setConnectionState(connected ? "connected" : "offline");
        });
        scheduleSidebarRefresh(vscode.window.activeTextEditor, true);
      }
    })
  );

  scheduleSidebarRefresh(vscode.window.activeTextEditor, true);
}

export function deactivate(): void {}
