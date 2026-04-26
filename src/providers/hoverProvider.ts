import * as vscode from "vscode";
import { OpenMetadataClient } from "../api/omClient";
import { getChronosSettings } from "../config/settings";

const HOVER_COLUMN_LIMIT = 6;
const WARNING_TAGS = new Set(["pii", "deprecated"]);

interface HoverColumn {
  name: string;
  dataType?: string;
  dataTypeDisplay?: string;
  tags?: Array<{ tagFQN?: string }>;
  children?: HoverColumn[];
}

const TABLE_FQN_REGEX =
  /(?<![\w.])(?:(?:[A-Za-z_][\w$]*)\.)?(?:[A-Za-z_][\w$]*)\.[A-Za-z_][\w$]*(?![\w.])/g;

function getFqnAtPosition(document: vscode.TextDocument, position: vscode.Position): string | null {
  const line = document.lineAt(position.line).text;
  TABLE_FQN_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TABLE_FQN_REGEX.exec(line)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (position.character >= start && position.character <= end) {
      return match[0];
    }
  }
  return null;
}

function flattenColumns(columns: HoverColumn[] = [], depth = 0): Array<{ name: string; dataType?: string; dataTypeDisplay?: string; tags?: Array<{ tagFQN?: string }>; depth: number }> {
  const flattened: Array<{ name: string; dataType?: string; dataTypeDisplay?: string; tags?: Array<{ tagFQN?: string }>; depth: number }> = [];

  for (const column of columns) {
    flattened.push({
      name: column.name,
      dataType: column.dataType,
      dataTypeDisplay: column.dataTypeDisplay,
      tags: column.tags,
      depth,
    });

    if (column.children?.length) {
      flattened.push(...flattenColumns(column.children, depth + 1));
    }
  }

  return flattened;
}

function normalizeUiBaseUrl(serverUrl: string): string {
  return serverUrl.replace(/\/api(?:\/v1)?\/?$/, "").replace(/\/+$/, "");
}

function buildOpenMetadataLinks(fqn: string): { table: string; lineage: string; tests: string } {
  const baseUrl = normalizeUiBaseUrl(getChronosSettings().serverUrl);
  const encodedFqn = encodeURIComponent(fqn);

  return {
    table: `${baseUrl}/table/${encodedFqn}`,
    lineage: `${baseUrl}/table/${encodedFqn}?tab=lineage`,
    tests: `${baseUrl}/table/${encodedFqn}?tab=tests`,
  };
}

function formatTag(tag: string): string {
  return tag;
}

function formatColumnLine(column: { name: string; dataType?: string; dataTypeDisplay?: string; tags?: Array<{ tagFQN?: string }>; depth: number }): string {
  const type = column.dataTypeDisplay?.trim() || column.dataType?.trim() || "unknown";
  const tagList = (column.tags ?? [])
    .map((tag) => tag.tagFQN?.split(".").pop() ?? tag.tagFQN ?? "")
    .filter((tag) => tag.trim().length > 0)
    .map((tag) => formatTag(tag));

  const indent = "  ".repeat(column.depth);
  const suffix = tagList.length > 0 ? ` — ${tagList.map((tag) => `\`${tag}\``).join(", ")}` : "";

  return `- ${indent}\`${column.name}\` · \`${type}\`${suffix}`;
}

export function createHoverProvider(client: OpenMetadataClient): vscode.HoverProvider {
  return {
    async provideHover(document, position) {
      const fqn = getFqnAtPosition(document, position);
      if (!fqn) {
        return null;
      }

      const context = await client.getTableContextByName(fqn);
      if (!context) {
        return null;
      }

      const { table, lineage, quality } = context;
      const links = buildOpenMetadataLinks(table.fullyQualifiedName);
      const columns = flattenColumns(table.columns).slice(0, HOVER_COLUMN_LIMIT);
      const columnLines = columns.length > 0 ? columns.map((column) => formatColumnLine(column)).join("\n") : "- None";

      const qualityLabel =
        quality.status === "healthy"
          ? "Healthy"
          : quality.status === "critical"
            ? "Critical"
            : quality.status === "warning"
              ? "Warning"
              : "Unknown";

      const tagList = table.tags.length > 0 ? table.tags.map(formatTag).map((tag) => `\`${tag}\``).join(", ") : "None";
      const ownerLine = table.ownerHref ? `[${table.ownerDisplayName}](${table.ownerHref})` : table.ownerDisplayName;
      const modelLine = table.dataModel?.modelType ? `**DBT model:** ${table.dataModel.modelType}` : undefined;

      const markdown = new vscode.MarkdownString(
        [
          `### Chronos-Lens: \`${table.fullyQualifiedName}\``,
          `**Description:** ${table.description}`,
          `**Owner:** ${ownerLine}`,
          `**Type:** ${table.tableType} · ${table.serviceType} · ${table.entityStatus}`,
          `**Quality:** ${qualityLabel} (${quality.passed} passed, ${quality.failed} failed, ${quality.aborted} aborted)`,
          `**Lineage:** ${lineage.upstreamNodes.length} upstream · ${lineage.downstreamNodes.length} downstream`,
          `**Tags:** ${tagList}`,
          modelLine,
          "**Columns:**",
          columnLines,
          `[Open table in OpenMetadata](${links.table}) | [View lineage](${links.lineage}) | [View tests](${links.tests})`,
        ]
          .filter((line): line is string => Boolean(line))
          .join("\n\n")
      );
      markdown.isTrusted = false;
      return new vscode.Hover(markdown);
    },
  };
}
