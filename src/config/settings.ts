import * as vscode from "vscode";

const CONFIG_NAMESPACE = "chronosLens";

export interface ChronosSettings {
  serverUrl: string;
  jwtToken: string;
  apiTimeoutMs: number;
}

export function getChronosSettings(): ChronosSettings {
  const config = vscode.workspace.getConfiguration(CONFIG_NAMESPACE);
  const serverUrl = config.get<string>("serverUrl", "http://localhost:8585");
  const jwtToken = config.get<string>("jwtToken", "");
  const apiTimeoutMs = config.get<number>("apiTimeoutMs", 8000);

  return {
    serverUrl,
    jwtToken,
    apiTimeoutMs,
  };
}

