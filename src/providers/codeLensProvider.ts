import * as vscode from "vscode";
import { OpenMetadataClient } from "../api/omClient";

interface TableRef {
  tableName: string;
  range: vscode.Range;
}

const TABLE_REF_REGEX = /\b(?:create\s+table|insert\s+into|from|join)\s+([A-Za-z_][\w$]*(?:\.[A-Za-z_][\w$]*){1,5})/gi;
const DBT_REF_REGEX = /\bref\(\s*['"]([A-Za-z_][\w$]*)['"]\s*\)|\bsource\(\s*['"]([A-Za-z_][\w$]*)['"]\s*,\s*['"]([A-Za-z_][\w$]*)['"]\s*\)/gi;

function extractTableReferences(document: vscode.TextDocument): TableRef[] {
  const refs: TableRef[] = [];
  const text = document.getText();

  TABLE_REF_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TABLE_REF_REGEX.exec(text)) !== null) {
    const tableName = match[1];
    const lineStart = document.positionAt(match.index);
    refs.push({ tableName, range: document.lineAt(lineStart.line).range });
  }

  DBT_REF_REGEX.lastIndex = 0;
  while ((match = DBT_REF_REGEX.exec(text)) !== null) {
    const refName = match[1] ?? (match[2] && match[3] ? `${match[2]}.${match[3]}` : null);
    if (!refName) {
      continue;
    }
    const lineStart = document.positionAt(match.index);
    refs.push({ tableName: refName, range: document.lineAt(lineStart.line).range });
  }

  return refs;
}

function qualityEmoji(status: string): string {
  if (status === "healthy") return "✅";
  if (status === "critical") return "🔴";
  if (status === "warning") return "🟡";
  return "⚪";
}

export class ChronosCodeLensProvider implements vscode.CodeLensProvider {
  constructor(private readonly client: OpenMetadataClient) {}

  public async provideCodeLenses(document: vscode.TextDocument): Promise<vscode.CodeLens[]> {
    const refs = extractTableReferences(document);

    const lenses = await Promise.all(
      refs.map(async (tableRef) => {
        try {
          const context = await this.client.getTableContextByName(tableRef.tableName);
          if (!context?.table?.id) {
            return null;
          }

          const { table, lineage, quality } = context;
          const downstream = lineage.downstreamNodes.length;
          const upstream = lineage.upstreamNodes.length;
          const owner = table.ownerDisplayName || "No owner";
          const hasPII = table.tags.some((t: string) => t.toLowerCase().includes("pii"));
          const qEmoji = qualityEmoji(quality.status);

          // Build rich badge
          const parts: string[] = [];
          parts.push(`${qEmoji} Quality: ${quality.passed}/${quality.total} passed`);
          parts.push(`👤 ${owner}`);
          if (upstream > 0) parts.push(`⬆ ${upstream} upstream`);
          if (downstream > 0) parts.push(`⬇ ${downstream} downstream`);
          if (hasPII) parts.push("⚠️ PII");

          return new vscode.CodeLens(tableRef.range, {
            title: `Chronos: ${parts.join(" │ ")}`,
            command: "chronosLens.showContext",
            arguments: [table.id, tableRef.tableName],
          });
        } catch {
          return null;
        }
      })
    );

    return lenses.filter((lens): lens is vscode.CodeLens => lens !== null);
  }
}
