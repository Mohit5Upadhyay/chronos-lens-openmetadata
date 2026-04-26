export interface OmTagLabel {
  tagFQN?: string;
  labelType?: string;
  source?: string;
  state?: string;
}

export interface OmEntityReference {
  id?: string;
  type?: string;
  name?: string;
  displayName?: string;
  fullyQualifiedName?: string;
  href?: string;
  deleted?: boolean;
}

export interface OmColumn {
  name: string;
  dataType?: string;
  dataTypeDisplay?: string;
  description?: string;
  fullyQualifiedName?: string;
  ordinalPosition?: number;
  tags?: OmTagLabel[];
  children?: OmColumn[];
}

export interface OmDataModelColumn {
  name?: string;
  description?: string;
  dataType?: string;
}

export interface OmDataModel {
  modelType?: string;
  description?: string;
  sql?: string;
  columns?: OmDataModelColumn[];
}

export interface OmTable {
  id?: string;
  name?: string;
  fullyQualifiedName?: string;
  displayName?: string;
  description?: string;
  href?: string;
  tableType?: string;
  serviceType?: string;
  entityStatus?: string;
  owner?: OmEntityReference;
  owners?: OmEntityReference[];
  tags?: OmTagLabel[];
  columns?: OmColumn[];
  testSuite?: OmEntityReference;
  dataModel?: OmDataModel;
}

export interface OmLineageNode {
  id: string;
  type?: string;
  fullyQualifiedName?: string;
  displayName?: string;
}

export interface ColumnLineageEdge {
  fromColumn: string;
  toColumn: string;
}

export interface OmLineageEdge {
  fromEntity: string;
  toEntity: string;
  columnLineage?: Array<{ fromColumns: string[]; toColumn: string }>;
}

export interface OmLineageResponse {
  entity?: OmLineageNode;
  nodes?: OmLineageNode[];
  upstreamEdges?: OmLineageEdge[];
  downstreamEdges?: OmLineageEdge[];
}

export interface LineageSummary {
  tableId: string;
  upstreamNodes: OmLineageNode[];
  downstreamNodes: OmLineageNode[];
  columnEdges: ColumnLineageEdge[];
}

export interface OmTestCaseResultValue {
  name?: string;
  value?: string;
}

export interface OmTestCaseResult {
  timestamp?: number;
  testCaseStatus?: string;
  result?: string;
  testResultValue?: OmTestCaseResultValue[];
}

export interface OmTestCase extends OmEntityReference {
  entityLink?: string;
  parameterValues?: Array<{ name?: string; value?: string }>;
  testDefinition?: OmEntityReference;
  testSuite?: OmEntityReference;
  testCaseResult?: OmTestCaseResult;
  owners?: OmEntityReference[];
}

export interface OmTestSuite extends OmEntityReference {
  displayName?: string;
  description?: string;
  executable?: boolean;
  owners?: OmEntityReference[];
  tests?: OmTestCase[];
}

export interface TableMetadataSummary {
  id: string | null;
  name: string | null;
  fullyQualifiedName: string;
  displayName: string;
  description: string;
  ownerName: string;
  ownerDisplayName: string;
  ownerHref: string | null;
  owners: OmEntityReference[];
  tags: string[];
  columns: OmColumn[];
  tableType: string;
  serviceType: string;
  entityStatus: string;
  href: string | null;
  testSuiteId: string | null;
  testSuiteDisplayName: string | null;
  dataModel: OmDataModel | null;
  updatedAt: number | null;
}

export interface TableQualityResultSummary {
  testCaseId: string;
  testCaseName: string;
  testCaseFullyQualifiedName: string;
  status: string;
  result: string;
  timestamp: number | null;
  entityLink: string | null;
  ownerName: string;
}

export interface TableQualitySummary {
  status: "healthy" | "warning" | "critical" | "unknown";
  passed: number;
  failed: number;
  aborted: number;
  total: number;
  suiteId: string | null;
  suiteName: string | null;
  suiteDisplayName: string | null;
  recentResults: TableQualityResultSummary[];
}

export interface DataFreshness {
  lastUpdated: number | null;
  pipelineName: string | null;
  pipelineStatus: string | null;
}

export interface TableContextSummary {
  table: TableMetadataSummary;
  lineage: LineageSummary;
  quality: TableQualitySummary;
  freshness: DataFreshness;
}
