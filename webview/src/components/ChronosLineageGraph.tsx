import React, { useCallback, useEffect, useMemo, useState } from "react";
import ReactFlow, {
  Background,
  BackgroundVariant,
  Controls,
  Edge,
  MarkerType,
  MiniMap,
  Node,
  NodeMouseHandler,
  Panel,
  Position,
  ReactFlowInstance,
} from "reactflow";
import "reactflow/dist/style.css";
import { MetadataNode } from "./MetadataNode";
import { LineagePayload, MetadataNodeData, OmLineageNode } from "../types";

const nodeTypes = { metadataNode: MetadataNode };

const COLUMN_POSITIONS = {
  upstream: 96,
  active: 432,
  downstream: 768,
} as const;

const LAYOUT = {
  centerY: 240,
  rowGap: 168,
} as const;

const EMPTY_LINEAGE: LineagePayload = {
  tableId: "",
  upstreamNodes: [],
  downstreamNodes: [],
};

interface ChronosLineageGraphProps {
  lineage?: LineagePayload;
}

function getDisplayName(node: OmLineageNode): string {
  return node.displayName?.trim() || node.fullyQualifiedName?.trim() || node.id;
}

function getNodeTags(node: OmLineageNode): string[] {
  return Array.isArray(node.tags) ? node.tags.map((tag) => tag.trim()).filter((tag) => tag.length > 0) : [];
}

function hasWarningTag(tags: string[]): boolean {
  return tags.some((tag) => {
    const normalized = tag.trim().toLowerCase();
    return normalized === "pii" || normalized === "deprecated";
  });
}

function resolveLineage(lineage?: LineagePayload): LineagePayload {
  if (!lineage || !lineage.tableId) {
    return EMPTY_LINEAGE;
  }

  const upstreamNodes = Array.isArray(lineage.upstreamNodes) ? lineage.upstreamNodes : [];
  const downstreamNodes = Array.isArray(lineage.downstreamNodes) ? lineage.downstreamNodes : [];

  return {
    tableId: lineage.tableId.trim(),
    tableFqn: lineage.tableFqn,
    tableTags: lineage.tableTags,
    upstreamNodes,
    downstreamNodes,
  };
}

function getStackedPositions(count: number, centerY: number, rowGap: number): number[] {
  if (count === 0) {
    return [];
  }

  const totalHeight = (count - 1) * rowGap;
  const startY = centerY - totalHeight / 2;
  return Array.from({ length: count }, (_, index) => startY + index * rowGap);
}

function buildNode(
  node: OmLineageNode,
  nodeType: MetadataNodeData["nodeType"],
  x: number,
  y: number
): Node<MetadataNodeData> {
  const tags = getNodeTags(node);

  return {
    id: node.id,
    type: "metadataNode",
    position: { x, y },
    sourcePosition: Position.Right,
    targetPosition: Position.Left,
    data: {
      id: node.id,
      fullyQualifiedName: getDisplayName(node),
      tags,
      nodeType,
    },
  };
}

function buildEdge(source: string, target: string, warningTags: readonly string[]): Edge {
  const warning = hasWarningTag([...warningTags]);
  const stroke = warning
    ? "#fb923c"
    : "rgba(255, 255, 255, 0.4)";

  return {
    id: `edge-${source}-${target}`,
    source,
    target,
    type: "smoothstep",
    animated: warning,
    style: {
      stroke,
      strokeWidth: warning ? 2.25 : 1.6,
      opacity: warning ? 0.95 : 0.72,
      strokeDasharray: warning ? "7 6" : "none",
    },
    markerEnd: {
      type: MarkerType.ArrowClosed,
      color: stroke,
    },
  };
}

function buildGraph(data: LineagePayload): { nodes: Node<MetadataNodeData>[]; edges: Edge[] } {
  const upstreamPositions = getStackedPositions(data.upstreamNodes.length, LAYOUT.centerY, LAYOUT.rowGap);
  const downstreamPositions = getStackedPositions(data.downstreamNodes.length, LAYOUT.centerY, LAYOUT.rowGap);

  const upstream = data.upstreamNodes.map((node, index) =>
    buildNode(node, "upstream", COLUMN_POSITIONS.upstream, upstreamPositions[index] ?? LAYOUT.centerY)
  );

  const activeNode = buildNode(
    {
      id: data.tableId,
      fullyQualifiedName: data.tableFqn || data.tableId,
      tags: data.tableTags ?? [],
      nodeType: "active",
    },
    "active",
    COLUMN_POSITIONS.active,
    LAYOUT.centerY
  );

  const downstream = data.downstreamNodes.map((node, index) =>
    buildNode(node, "downstream", COLUMN_POSITIONS.downstream, downstreamPositions[index] ?? LAYOUT.centerY)
  );

  const edges: Edge[] = [
      ...upstream.map((node) => buildEdge(node.id, activeNode.id, node.data.tags)),
    ...downstream.map((node) => buildEdge(activeNode.id, node.id, node.data.tags)),
  ];

  return { nodes: [...upstream, activeNode, ...downstream], edges };
}

export function ChronosLineageGraph({ lineage }: ChronosLineageGraphProps): JSX.Element {
  const graphData = useMemo(() => resolveLineage(lineage), [lineage]);
  const columnEdges = useMemo(() => lineage?.columnEdges ?? [], [lineage]);
  const { nodes, edges } = useMemo(() => buildGraph(graphData), [graphData]);
  const [reactFlowInstance, setReactFlowInstance] = useState<ReactFlowInstance | null>(null);

  useEffect(() => {
    if (!reactFlowInstance || nodes.length === 0) {
      return;
    }

    const frameId = window.requestAnimationFrame(() => {
      reactFlowInstance.fitView({ padding: 0.24, duration: 250, includeHiddenNodes: false });
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [nodes, reactFlowInstance]);

  const onNodeClick = useCallback<NodeMouseHandler<MetadataNodeData>>((_event, node) => {
    console.log(node.id);
  }, []);

  if (!nodes.length) {
    return (
      <div
        className="flex h-full w-full items-center justify-center text-sm"
        style={{ backgroundColor: "transparent", color: "rgba(255,255,255,0.7)" }}
      >
        No lineage data available.
      </div>
    );
  }

  return (
    <div className="h-full w-full relative" style={{ backgroundColor: "transparent" }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onInit={(instance) => setReactFlowInstance(instance)}
        minZoom={0.3}
        maxZoom={1.8}
        onNodeClick={onNodeClick}
        nodesConnectable={false}
        nodesDraggable={false}
        style={{ backgroundColor: "transparent" }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={22}
          size={1}
          color="rgba(255,255,255,0.15)"
        />
        <MiniMap
          position="bottom-right"
          pannable
          zoomable
          style={{
            background: "rgba(0,0,0,0.5)",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: 12,
            boxShadow: "0 12px 30px rgba(0,0,0,0.5)",
            backdropFilter: "blur(12px)",
          }}
          maskColor="rgba(0,0,0,0.6)"
          nodeColor={(node) => {
            const nodeData = node.data as MetadataNodeData;

            if (nodeData.nodeType === "active") {
              return "#6366f1";
            }

            return hasWarningTag(nodeData.tags)
              ? "#fb923c"
              : "rgba(255,255,255,0.1)";
          }}
          nodeStrokeColor={(node) => {
            const nodeData = node.data as MetadataNodeData;

            if (nodeData.nodeType === "active") {
              return "#6366f1";
            }

            return hasWarningTag(nodeData.tags)
              ? "#fb923c"
              : "rgba(255,255,255,0.2)";
          }}
          nodeBorderRadius={12}
        />
        <Controls
          position="bottom-right"
          style={{
            background: "var(--vscode-editor-background)",
            border: "1px solid var(--vscode-input-border)",
            borderRadius: 12,
            boxShadow: "0 12px 30px color-mix(in srgb, var(--vscode-editor-foreground) 12%, transparent)",
          }}
        />
        <Panel position="top-left">
          <div
            className="rounded-md border px-3 py-2 text-xs shadow-[0_0_15px_rgba(0,0,0,0.5)] glass-card backdrop-blur-md"
            style={{
              borderColor: "rgba(255,255,255,0.1)",
              color: "#fff",
            }}
          >
            <div className="font-medium">Chronos-Lens Lineage Graph</div>
            <div className="mt-1 opacity-70">
              {graphData.upstreamNodes.length} upstream · {graphData.downstreamNodes.length} downstream
              {columnEdges.length > 0 ? ` · ${columnEdges.length} column mappings` : ""}
            </div>
          </div>
        </Panel>
      </ReactFlow>

      {/* Column-level lineage panel */}
      {columnEdges.length > 0 && (
        <div
          className="absolute bottom-3 left-3 right-3 rounded-xl border px-4 py-3 backdrop-blur-xl"
          style={{
            borderColor: "rgba(255,255,255,0.1)",
            background: "rgba(0,0,0,0.7)",
            color: "#fff",
            maxHeight: "140px",
            overflowY: "auto",
          }}
        >
          <div className="text-[10px] uppercase tracking-[0.14em] opacity-60 mb-2 font-semibold">
            Column-Level Lineage
          </div>
          <div className="flex flex-wrap gap-2">
            {columnEdges.map((edge, i) => (
              <div
                key={`${edge.fromColumn}-${edge.toColumn}-${i}`}
                className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px]"
                style={{ borderColor: "rgba(139,92,246,0.3)", background: "rgba(139,92,246,0.08)" }}
              >
                <span style={{ color: "#a78bfa" }}>{edge.fromColumn}</span>
                <span style={{ opacity: 0.5 }}>→</span>
                <span style={{ color: "#60a5fa" }}>{edge.toColumn}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
