import { BarChart3, Database, TableProperties } from "lucide-react";
import React from "react";
import { Handle, NodeProps, Position } from "reactflow";
import { MetadataNodeData } from "../types";

const WARNING_TAGS = new Set(["pii", "deprecated"]);

function isWarningTag(tag: string): boolean {
  return WARNING_TAGS.has(tag.trim().toLowerCase());
}

function getNodeKindLabel(nodeType: MetadataNodeData["nodeType"]): string {
  if (nodeType === "upstream") {
    return "Upstream";
  }

  if (nodeType === "active") {
    return "Active";
  }

  return "Downstream";
}

function NodeIcon({ nodeType }: { nodeType: MetadataNodeData["nodeType"] }): JSX.Element {
  if (nodeType === "upstream") {
    return <Database size={14} className="shrink-0" />;
  }
  if (nodeType === "active") {
    return <TableProperties size={14} className="shrink-0" />;
  }
  return <BarChart3 size={14} className="shrink-0" />;
}

export function MetadataNode({ data }: NodeProps<MetadataNodeData>): JSX.Element {
  const isActive = data.nodeType === "active";
  const hasWarningTags = data.tags.some(isWarningTag);
  const borderColor = isActive
    ? "rgba(99, 102, 241, 0.8)"
    : hasWarningTags
      ? "rgba(251, 146, 60, 0.8)"
      : "rgba(255, 255, 255, 0.15)";

  return (
    <div
      className={`min-w-[280px] max-w-[320px] rounded-xl border px-3 py-3 backdrop-blur-xl transition-all duration-300 ${
        isActive ? "glass-panel shadow-[0_0_30px_rgba(99,102,241,0.3)] scale-[1.02]" : "glass-card hover:scale-[1.02] hover:shadow-lg"
      }`}
      style={{
        color: "#fff",
        borderColor,
        boxShadow: isActive
          ? "0 0 0 1px rgba(99,102,241,0.5), 0 0 25px rgba(99,102,241,0.25)"
          : hasWarningTags
            ? "0 0 0 1px rgba(251,146,60,0.5), 0 0 20px rgba(251,146,60,0.15)"
            : "none",
      }}
      title={data.fullyQualifiedName}
    >
      <Handle
        type="target"
        position={Position.Left}
        style={{ background: borderColor, border: "none" }}
      />
      <Handle
        type="source"
        position={Position.Right}
        style={{ background: borderColor, border: "none" }}
      />

      <div className="flex items-start gap-3">
        <div
          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border"
          style={{
            borderColor,
            background: isActive
              ? "rgba(99,102,241,0.15)"
              : "rgba(255,255,255,0.05)",
          }}
        >
          <NodeIcon nodeType={data.nodeType} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold leading-5">{data.fullyQualifiedName.split(".").pop() ?? data.fullyQualifiedName}</div>
          <div className="mt-1 flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] opacity-70">
            <span>{getNodeKindLabel(data.nodeType)}</span>
            {hasWarningTags ? (
              <span
                className="rounded-full border px-2 py-0.5"
                style={{
                  borderColor: "rgba(251,146,60,0.4)",
                  color: "#fb923c",
                  background: "rgba(251,146,60,0.15)",
                }}
              >
                Warning
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div
        className="my-3 h-px"
        style={{ background: "rgba(255,255,255,0.15)" }}
      />

      <div>
        <div className="mb-1 text-[11px] uppercase tracking-[0.18em] opacity-70">Tags</div>
        {data.tags.length === 0 ? (
          <div className="text-xs opacity-60">No tags</div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {data.tags.map((tag, index) => {
              const warning = isWarningTag(tag);
              return (
                <span
                  key={`${tag}-${index}`}
                  className="rounded-full border px-2 py-0.5"
                  style={{
                    borderColor: warning ? "rgba(251,146,60,0.4)" : "rgba(255,255,255,0.2)",
                    color: warning ? "#fb923c" : "#fff",
                    background: warning
                      ? "rgba(251,146,60,0.15)"
                      : "rgba(255,255,255,0.05)",
                  }}
                >
                  {tag}
                </span>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

