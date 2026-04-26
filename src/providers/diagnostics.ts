import * as vscode from "vscode";
import { OpenMetadataClient } from "../api/omClient";

interface GovernanceScanResult {
  totalTables: number;
  piiColumns: number;
  warnings: number;
  schemaErrors: number;
}

const TABLE_REGEX = /(?:from|join|create\s+table|insert\s+into)\s+([A-Za-z_][\w$]*(?:\.[A-Za-z_][\w$]*){1,5})/gi;
const DBT_REF_REGEX = /\bref\(\s*['"]([A-Za-z_][\w$]*)['"]\s*\)|\bsource\(\s*['"]([A-Za-z_][\w$]*)['"]\s*,\s*['"]([A-Za-z_][\w$]*)['"]\s*\)/gi;
const GOVERNANCE_TAGS = new Set(["pii", "deprecated", "sensitive"]);

// Matches SELECT column references like: SELECT col1, col2, t.col3
const SELECT_COLS_REGEX = /\bselect\b\s+([\s\S]*?)\bfrom\b/gi;
const COLUMN_REF_REGEX = /\b(?:[A-Za-z_]\w*\.)?([A-Za-z_]\w*)\b/g;
const SQL_KEYWORDS = new Set([
  "select", "from", "where", "join", "on", "and", "or", "not", "in", "as",
  "left", "right", "inner", "outer", "cross", "full", "group", "by", "order",
  "having", "limit", "offset", "union", "all", "distinct", "case", "when",
  "then", "else", "end", "null", "true", "false", "is", "between", "like",
  "exists", "insert", "into", "values", "update", "set", "delete", "create",
  "table", "drop", "alter", "index", "view", "count", "sum", "avg", "min",
  "max", "coalesce", "cast", "if", "ifnull", "isnull", "nullif", "asc", "desc",
]);

function debounce<T extends (...args: never[]) => void>(callback: T, delayMs: number): T {
  let timer: NodeJS.Timeout | undefined;
  return ((...args: Parameters<T>) => {
    if (timer) {
      clearTimeout(timer);
    }
    timer = setTimeout(() => callback(...args), delayMs);
  }) as T;
}

function extractTableNames(text: string): Set<string> {
  const tableNames = new Set<string>();

  TABLE_REGEX.lastIndex = 0;
  let tableMatch: RegExpExecArray | null;
  while ((tableMatch = TABLE_REGEX.exec(text)) !== null) {
    tableNames.add(tableMatch[1]);
  }

  DBT_REF_REGEX.lastIndex = 0;
  let dbtMatch: RegExpExecArray | null;
  while ((dbtMatch = DBT_REF_REGEX.exec(text)) !== null) {
    const refName = dbtMatch[1] ?? (dbtMatch[2] && dbtMatch[3] ? `${dbtMatch[2]}.${dbtMatch[3]}` : null);
    if (refName) {
      tableNames.add(refName);
    }
  }

  return tableNames;
}

export class ChronosDiagnostics implements vscode.Disposable {
  private readonly collection = vscode.languages.createDiagnosticCollection("ChronosGovernance");

  constructor(private readonly client: OpenMetadataClient) {}

  public register(context: vscode.ExtensionContext): void {
    const refreshDebounced = debounce((document: vscode.TextDocument) => {
      void this.updateDiagnostics(document);
    }, 800);

    const onChange = vscode.workspace.onDidChangeTextDocument((event) => {
      const document = event.document;
      if (this.isSqlDocument(document)) {
        refreshDebounced(document);
      }
    });

    const onSave = vscode.workspace.onDidSaveTextDocument((document) => {
      if (this.isSqlDocument(document)) {
        void this.updateDiagnostics(document);
      }
    });

    context.subscriptions.push(this.collection, onChange, onSave, this);
  }

  public async validateWorkspace(): Promise<GovernanceScanResult> {
    const files = await vscode.workspace.findFiles("**/*.{sql,sql.j2}");
    let totalTables = 0;
    let piiColumns = 0;
    let warnings = 0;
    let schemaErrors = 0;

    for (const uri of files) {
      const document = await vscode.workspace.openTextDocument(uri);
      const summary = await this.updateDiagnostics(document);
      totalTables += summary.totalTables;
      piiColumns += summary.piiColumns;
      warnings += summary.warnings;
      schemaErrors += summary.schemaErrors;
    }

    return { totalTables, piiColumns, warnings, schemaErrors };
  }

  public async updateDiagnostics(document: vscode.TextDocument): Promise<GovernanceScanResult> {
    if (!this.isSqlDocument(document)) {
      this.collection.delete(document.uri);
      return { totalTables: 0, piiColumns: 0, warnings: 0, schemaErrors: 0 };
    }

    const diagnostics: vscode.Diagnostic[] = [];
    const text = document.getText();
    const tableNames = extractTableNames(text);

    let piiColumns = 0;
    let schemaErrors = 0;

    for (const tableName of tableNames) {
      const table = await this.client.getTableByName(tableName);
      if (!table) {
        continue;
      }

      // --- PII / Governance warnings ---
      const sensitive = this.client.findSensitiveColumns(table);
      for (const sensitiveColumn of sensitive) {
        const tag = sensitiveColumn.tag.split(".").pop()?.toLowerCase() ?? "";
        if (!GOVERNANCE_TAGS.has(tag)) {
          continue;
        }
        piiColumns += 1;
        const columnRegex = new RegExp(`\\b${sensitiveColumn.columnName}\\b`, "gi");
        let columnMatch: RegExpExecArray | null;
        while ((columnMatch = columnRegex.exec(text)) !== null) {
          const start = document.positionAt(columnMatch.index);
          const end = document.positionAt(columnMatch.index + columnMatch[0].length);
          const diagnostic = new vscode.Diagnostic(
            new vscode.Range(start, end),
            `⚠️ Chronos Governance: "${sensitiveColumn.columnName}" is tagged ${sensitiveColumn.tag}. Handle with care.`,
            vscode.DiagnosticSeverity.Warning
          );
          diagnostic.source = "Chronos-Lens";
          diagnostics.push(diagnostic);
        }
      }

      // --- Schema Validation (Task 6) ---
      // Extract column names from the table's schema
      const knownColumns = new Set(
        (table.columns ?? []).map((c) => c.name.toLowerCase())
      );
      // Also add * as valid
      knownColumns.add("*");

      // Find SELECT ... FROM <thisTable> blocks and validate columns
      SELECT_COLS_REGEX.lastIndex = 0;
      let selectMatch: RegExpExecArray | null;
      while ((selectMatch = SELECT_COLS_REGEX.exec(text)) !== null) {
        // Check if this SELECT is for this specific table
        const afterFrom = text.substring(selectMatch.index + selectMatch[0].length).trim();
        if (!afterFrom.toLowerCase().startsWith(tableName.toLowerCase().split(".").pop() ?? "") &&
            !afterFrom.toLowerCase().includes(tableName.toLowerCase())) {
          continue;
        }

        const selectClause = selectMatch[1];
        const selectOffset = selectMatch.index + selectMatch[0].indexOf(selectClause);

        COLUMN_REF_REGEX.lastIndex = 0;
        let colRef: RegExpExecArray | null;
        while ((colRef = COLUMN_REF_REGEX.exec(selectClause)) !== null) {
          const colName = colRef[1].toLowerCase();
          // Skip SQL keywords, numbers, aliases
          if (SQL_KEYWORDS.has(colName) || /^\d+$/.test(colName)) {
            continue;
          }
          if (knownColumns.size > 1 && !knownColumns.has(colName)) {
            schemaErrors += 1;
            const absOffset = selectOffset + colRef.index + (colRef[0].length - colRef[1].length);
            const start = document.positionAt(absOffset);
            const end = document.positionAt(absOffset + colRef[1].length);
            const diagnostic = new vscode.Diagnostic(
              new vscode.Range(start, end),
              `🔍 Chronos Schema: Column "${colRef[1]}" not found in ${tableName}. Available: ${[...knownColumns].filter(c => c !== "*").slice(0, 5).join(", ")}...`,
              vscode.DiagnosticSeverity.Error
            );
            diagnostic.source = "Chronos-Lens";
            diagnostics.push(diagnostic);
          }
        }
      }
    }

    this.collection.set(document.uri, diagnostics);
    return {
      totalTables: tableNames.size,
      piiColumns,
      warnings: diagnostics.length,
      schemaErrors,
    };
  }

  public dispose(): void {
    this.collection.dispose();
  }

  private isSqlDocument(document: vscode.TextDocument): boolean {
    return (
      document.languageId === "sql" ||
      document.languageId === "sql-j2" ||
      document.uri.fsPath.endsWith(".sql") ||
      document.uri.fsPath.endsWith(".sql.j2")
    );
  }
}
