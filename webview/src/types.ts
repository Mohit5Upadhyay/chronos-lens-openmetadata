export interface OmLineageNode {
  id: string;
  fullyQualifiedName?: string;
  displayName?: string;
  tags?: string[];
  nodeType?: "upstream" | "active" | "downstream";
}

export interface OmLineageEdge {
  fromEntity: OmLineageNode;
  toEntity: OmLineageNode;
}

export interface ColumnLineageEdge {
  fromColumn: string;
  toColumn: string;
}

export interface LineagePayload {
  tableId: string;
  tableFqn?: string;
  tableTags?: string[];
  upstreamNodes: OmLineageNode[];
  downstreamNodes: OmLineageNode[];
  columnEdges?: ColumnLineageEdge[];
}

export interface ContextLinkSet {
  table: string | null;
  lineage: string | null;
  tests: string | null;
}

export type DashboardViewMode = "overview" | "metadata" | "lineage" | "quality" | "workspace";

export interface ContextOwner {
  id: string | null;
  name: string;
  displayName: string;
  href: string | null;
}

export interface ContextColumn {
  name: string;
  dataType: string;
  description: string;
  tags: string[];
  depth: number;
  fullyQualifiedName: string;
}

export interface ContextDataModelColumn {
  name: string;
  description: string;
  dataType: string;
}

export interface ContextDataModel {
  modelType: string;
  description: string;
  sql: string;
  columns: ContextDataModelColumn[];
}

export interface ContextTable {
  id: string | null;
  fullyQualifiedName: string;
  displayName: string;
  description: string;
  tableType: string;
  serviceType: string;
  entityStatus: string;
  href: string | null;
  tags: string[];
  owners: ContextOwner[];
  columns: ContextColumn[];
  dataModel: ContextDataModel | null;
  testSuiteId: string | null;
  testSuiteDisplayName: string | null;
}

export interface ContextTestResult {
  testCaseId: string;
  testCaseName: string;
  testCaseFullyQualifiedName: string;
  status: string;
  result: string;
  timestamp: number | null;
  entityLink: string | null;
  ownerName: string;
}

export interface ContextQualitySummary {
  status: "healthy" | "warning" | "critical" | "unknown";
  passed: number;
  failed: number;
  aborted: number;
  total: number;
  suiteId: string | null;
  suiteName: string | null;
  suiteDisplayName: string | null;
  recentResults: ContextTestResult[];
}

export interface DataFreshness {
  lastUpdated: number | null;
  pipelineName: string | null;
  pipelineStatus: string | null;
}

export interface TableContextPayload {
  table: ContextTable;
  lineage: LineagePayload;
  quality: ContextQualitySummary;
  freshness: DataFreshness;
  links: ContextLinkSet;
  viewMode: DashboardViewMode;
  workspace?: {
    sqlText: string;
    queryColumns: string[];
    detectedTables: string[];
  };
}

export interface MetadataNodeData {
  id: string;
  fullyQualifiedName: string;
  tags: string[];
  nodeType: "upstream" | "active" | "downstream";
}
