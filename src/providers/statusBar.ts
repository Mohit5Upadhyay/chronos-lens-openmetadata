import * as vscode from "vscode";

/**
 * Status bar item that shows the current table context and connection state.
 * Clicking it opens the context panel.
 */
export class ChronosStatusBar implements vscode.Disposable {
  private readonly item: vscode.StatusBarItem;

  constructor() {
    this.item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    this.item.command = "chronosLens.showContext";
    this.setDisconnected();
    this.item.show();
  }

  public setConnected(tableFqn?: string): void {
    const shortName = tableFqn
      ? tableFqn.split(".").pop() ?? tableFqn
      : "Ready";
    this.item.text = `$(database) Chronos: ${shortName} • $(circle-filled)`;
    this.item.tooltip = tableFqn
      ? `Chronos-Lens: ${tableFqn}\nClick to open context panel`
      : "Chronos-Lens: Connected to OpenMetadata\nClick to open context panel";
    this.item.backgroundColor = undefined;
  }

  public setDisconnected(): void {
    this.item.text = "$(database) Chronos: Offline";
    this.item.tooltip = "Chronos-Lens: Not connected to OpenMetadata";
    this.item.backgroundColor = new vscode.ThemeColor("statusBarItem.warningBackground");
  }

  public setLoading(): void {
    this.item.text = "$(loading~spin) Chronos: Loading...";
    this.item.tooltip = "Chronos-Lens: Fetching metadata...";
  }

  public setTable(tableFqn: string, quality?: string): void {
    const shortName = tableFqn.split(".").pop() ?? tableFqn;
    const qIcon = quality === "healthy" ? "$(pass)" :
                  quality === "critical" ? "$(error)" :
                  quality === "warning" ? "$(warning)" : "$(circle-outline)";
    this.item.text = `$(database) Chronos: ${shortName} ${qIcon}`;
    this.item.tooltip = `${tableFqn}\nQuality: ${quality ?? "unknown"}\nClick to open context panel`;
    this.item.backgroundColor = undefined;
  }

  public dispose(): void {
    this.item.dispose();
  }
}
