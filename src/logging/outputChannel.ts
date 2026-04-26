import * as vscode from "vscode";

export const CHRONOS_LOG_CHANNEL = "Chronos-Lens Build Logs";

export function createChronosOutputChannel(): vscode.OutputChannel {
  return vscode.window.createOutputChannel(CHRONOS_LOG_CHANNEL);
}

