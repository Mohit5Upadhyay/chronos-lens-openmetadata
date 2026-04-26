import * as vscode from "vscode";

const TABLE_REF_REGEX = /\b(?:create\s+table|insert\s+into|from|join)\s+([A-Za-z_][\w$]*(?:\.[A-Za-z_][\w$]*){1,5})/gi;
const DBT_REF_REGEX = /\bref\(\s*['"]([A-Za-z_][\w$]*)['"]\s*\)|\bsource\(\s*['"]([A-Za-z_][\w$]*)['"]\s*,\s*['"]([A-Za-z_][\w$]*)['"]\s*\)/gi;

interface ReferenceMatch {
  value: string;
  start: number;
  end: number;
}

function extractMatchesFromLine(line: string): ReferenceMatch[] {
  const matches: ReferenceMatch[] = [];

  TABLE_REF_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TABLE_REF_REGEX.exec(line)) !== null) {
    const value = match[1];
    const valueStart = match.index + match[0].lastIndexOf(value);
    matches.push({
      value,
      start: valueStart,
      end: valueStart + value.length,
    });
  }

  DBT_REF_REGEX.lastIndex = 0;
  while ((match = DBT_REF_REGEX.exec(line)) !== null) {
    const value = match[1] ?? (match[2] && match[3] ? `${match[2]}.${match[3]}` : null);
    if (!value) {
      continue;
    }
    matches.push({
      value,
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  return matches.sort((left, right) => left.start - right.start || left.end - right.end);
}

function extractFromText(text: string): string | null {
  TABLE_REF_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  DBT_REF_REGEX.lastIndex = 0;
  while ((match = TABLE_REF_REGEX.exec(text)) !== null) {
    return match[1];
  }

  while ((match = DBT_REF_REGEX.exec(text)) !== null) {
    const refName = match[1] ?? (match[2] && match[3] ? `${match[2]}.${match[3]}` : null);
    if (refName) {
      return refName;
    }
  }

  return null;
}

export function findTableReferenceAtPosition(document: vscode.TextDocument, position: vscode.Position): string | null {
  const matches = extractMatchesFromLine(document.lineAt(position.line).text);
  const match = matches.find((candidate) => position.character >= candidate.start && position.character <= candidate.end);
  return match?.value ?? null;
}

export function findFirstTableReference(document: vscode.TextDocument): string | null {
  for (let lineIndex = 0; lineIndex < document.lineCount; lineIndex += 1) {
    const matches = extractMatchesFromLine(document.lineAt(lineIndex).text);
    if (matches.length > 0) {
      return matches[0].value;
    }
  }

  return extractFromText(document.getText());
}