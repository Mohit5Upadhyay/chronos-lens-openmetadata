import React, { useMemo } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Database,
  GitBranch,
  Shield,
  Sparkles,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { TableContextPayload } from "../types";

interface ChronosHealthDashboardProps {
  context?: TableContextPayload;
}

interface HealthMetric {
  name: string;
  score: number;
  maxScore: number;
  icon: React.ReactNode;
  color: string;
  description: string;
}

interface RiskItem {
  type: "warning" | "critical" | "info";
  message: string;
  details?: string;
}

function calculateHealthMetrics(context?: TableContextPayload): HealthMetric[] {
  if (!context?.table) {
    return [
      { name: "Metadata", score: 0, maxScore: 25, icon: <Database size={16} />, color: "#6366f1", description: "Table metadata completeness" },
      { name: "Quality", score: 0, maxScore: 25, icon: <Shield size={16} />, color: "#10b981", description: "Data quality test results" },
      { name: "Lineage", score: 0, maxScore: 25, icon: <GitBranch size={16} />, color: "#f59e0b", description: "Dependency coverage" },
      { name: "Governance", score: 0, maxScore: 25, icon: <Users size={16} />, color: "#ec4899", description: "Ownership and classification" },
    ];
  }

  const { table, quality, lineage } = context;

  // Metadata score
  const hasDescription = table.description && table.description !== "No description available" ? 15 : 0;
  const hasColumns = table.columns.length > 0 ? 10 : 0;
  const metadataScore = hasDescription + hasColumns;

  // Quality score
  let qualityScore = 0;
  if (quality.status === "healthy") qualityScore = 25;
  else if (quality.status === "warning") qualityScore = 15;
  else if (quality.status === "critical") qualityScore = 5;
  else qualityScore = 10; // unknown

  // Lineage score
  const hasUpstream = lineage.upstreamNodes.length > 0 ? 12 : 0;
  const hasDownstream = lineage.downstreamNodes.length > 0 ? 13 : 0;
  const lineageScore = hasUpstream + hasDownstream;

  // Governance score
  const hasOwner = table.owners.length > 0 ? 15 : 0;
  const hasTags = table.tags.length > 0 ? 10 : 0;
  const governanceScore = hasOwner + hasTags;

  return [
    { name: "Metadata", score: metadataScore, maxScore: 25, icon: <Database size={16} />, color: "#6366f1", description: "Table metadata completeness" },
    { name: "Quality", score: qualityScore, maxScore: 25, icon: <Shield size={16} />, color: "#10b981", description: "Data quality test results" },
    { name: "Lineage", score: lineageScore, maxScore: 25, icon: <GitBranch size={16} />, color: "#f59e0b", description: "Dependency coverage" },
    { name: "Governance", score: governanceScore, maxScore: 25, icon: <Users size={16} />, color: "#ec4899", description: "Ownership and classification" },
  ];
}

function calculateOverallScore(metrics: HealthMetric[]): number {
  const total = metrics.reduce((sum, m) => sum + m.score, 0);
  return Math.round((total / 100) * 100);
}

function getScoreColor(score: number): string {
  if (score >= 80) return "#10b981";
  if (score >= 60) return "#f59e0b";
  if (score >= 40) return "#f97316";
  return "#ef4444";
}

function getScoreLabel(score: number): string {
  if (score >= 80) return "Excellent";
  if (score >= 60) return "Good";
  if (score >= 40) return "Fair";
  return "Needs Attention";
}

function identifyRisks(context?: TableContextPayload): RiskItem[] {
  const risks: RiskItem[] = [];
  if (!context?.table) return risks;

  const { table, quality } = context;

  if (quality.failed > 0) {
    risks.push({
      type: "critical",
      message: `${quality.failed} failing data quality test${quality.failed === 1 ? "" : "s"}`,
      details: "Review the Quality tab for details",
    });
  }

  if (table.owners.length === 0) {
    risks.push({
      type: "warning",
      message: "No owner assigned",
      details: "Consider assigning an owner in OpenMetadata",
    });
  }

  if (!table.description || table.description === "No description available") {
    risks.push({
      type: "info",
      message: "Missing table description",
      details: "Add a description in OpenMetadata",
    });
  }

  const piiColumns = table.columns.filter(c => c.tags?.some(t => t.toLowerCase().includes("pii")));
  if (piiColumns.length > 0) {
    risks.push({
      type: "warning",
      message: `${piiColumns.length} PII column${piiColumns.length === 1 ? "" : "s"} detected`,
      details: "Ensure proper access controls are in place",
    });
  }

  if (quality.total === 0) {
    risks.push({
      type: "info",
      message: "No data quality tests configured",
      details: "Consider adding test suites in OpenMetadata",
    });
  }

  return risks;
}

function CircularProgress({ 
  score, 
  size = 140, 
  strokeWidth = 10 
}: { 
  score: number; 
  size?: number; 
  strokeWidth?: number;
}) {
  const color = getScoreColor(score);
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="transform -rotate-90">
        {/* Background circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.05)"
          strokeWidth={strokeWidth}
        />
        {/* Progress circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition: "stroke-dashoffset 0.8s ease-out",
            filter: `drop-shadow(0 0 8px ${color}50)`,
          }}
        />
      </svg>
      <div 
        className="absolute inset-0 flex flex-col items-center justify-center"
        style={{ color }}
      >
        <span className="text-3xl font-bold" style={{ textShadow: `0 0 20px ${color}50` }}>
          {score}
        </span>
        <span className="text-[10px] uppercase tracking-wider opacity-70">Health</span>
      </div>
    </div>
  );
}

function MetricCard({ metric }: { metric: HealthMetric }) {
  const percentage = Math.round((metric.score / metric.maxScore) * 100);
  
  return (
    <div 
      className="rounded-xl glass-card p-4 transition-all duration-300 hover:scale-[1.02] hover:shadow-lg group"
      style={{ borderColor: `${metric.color}30` }}
    >
      <div className="flex items-center gap-3 mb-2">
        <div 
          className="w-8 h-8 rounded-lg flex items-center justify-center transition-all group-hover:scale-110"
          style={{ 
            background: `${metric.color}20`,
            color: metric.color,
            boxShadow: `0 0 15px ${metric.color}30`,
          }}
        >
          {metric.icon}
        </div>
        <span className="font-medium text-sm" style={{ color: metric.color }}>
          {metric.name}
        </span>
      </div>
      
      <div className="flex items-end gap-2">
        <span className="text-2xl font-bold" style={{ color: metric.color }}>
          {metric.score}
        </span>
        <span className="text-xs opacity-50 mb-1">/ {metric.maxScore}</span>
      </div>
      
      <div className="mt-2 h-1.5 rounded-full overflow-hidden bg-white/5">
        <div 
          className="h-full rounded-full transition-all duration-700 ease-out"
          style={{ 
            width: `${percentage}%`,
            background: `linear-gradient(90deg, ${metric.color}80, ${metric.color})`,
            boxShadow: `0 0 8px ${metric.color}50`,
          }}
        />
      </div>
      
      <p className="mt-2 text-[11px] opacity-60">{metric.description}</p>
    </div>
  );
}

function RiskCard({ risk }: { risk: RiskItem }) {
  const colors = {
    critical: { bg: "rgba(239,68,68,0.1)", border: "rgba(239,68,68,0.4)", icon: "#ef4444" },
    warning: { bg: "rgba(245,158,11,0.1)", border: "rgba(245,158,11,0.4)", icon: "#f59e0b" },
    info: { bg: "rgba(99,102,241,0.1)", border: "rgba(99,102,241,0.4)", icon: "#6366f1" },
  };
  const color = colors[risk.type];

  return (
    <div 
      className="rounded-lg p-3 flex items-start gap-3 transition-all hover:scale-[1.01]"
      style={{ 
        background: color.bg,
        border: `1px solid ${color.border}`,
      }}
    >
      <div style={{ color: color.icon }}>
        {risk.type === "critical" ? <AlertCircle size={16} /> : 
         risk.type === "warning" ? <AlertCircle size={16} /> : 
         <Zap size={16} />}
      </div>
      <div className="flex-1">
        <p className="text-sm font-medium">{risk.message}</p>
        {risk.details && (
          <p className="text-xs opacity-60 mt-1">{risk.details}</p>
        )}
      </div>
    </div>
  );
}

export function ChronosHealthDashboard({ context }: ChronosHealthDashboardProps): JSX.Element {
  const metrics = useMemo(() => calculateHealthMetrics(context), [context]);
  const overallScore = useMemo(() => calculateOverallScore(metrics), [metrics]);
  const risks = useMemo(() => identifyRisks(context), [context]);
  const scoreLabel = getScoreLabel(overallScore);
  const scoreColor = getScoreColor(overallScore);

  const tableName = context?.table?.displayName || "Unknown Table";
  const hasData = Boolean(context?.table);

  return (
    <div className="h-full overflow-auto">
      {/* Animated background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div 
          className="absolute top-0 left-1/4 w-96 h-96 rounded-full opacity-20"
          style={{ 
            background: `radial-gradient(circle, ${scoreColor}40, transparent 70%)`,
            filter: "blur(60px)",
            animation: "pulse 4s ease-in-out infinite",
          }}
        />
        <div 
          className="absolute bottom-0 right-1/4 w-64 h-64 rounded-full opacity-10"
          style={{ 
            background: `radial-gradient(circle, #6366f140, transparent 70%)`,
            filter: "blur(40px)",
            animation: "pulse 6s ease-in-out infinite reverse",
          }}
        />
      </div>

      <div className="relative z-10 p-6 space-y-6">
        {/* Header */}
        <div className="glass-panel rounded-2xl p-6 shadow-2xl">
          <div className="flex items-center gap-3 mb-4">
            <div 
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ 
                background: `linear-gradient(135deg, ${scoreColor}40, ${scoreColor}20)`,
                boxShadow: `0 0 20px ${scoreColor}30`,
              }}
            >
              <Sparkles size={20} style={{ color: scoreColor }} />
            </div>
            <div>
              <h1 className="text-xl font-bold">Data Health Dashboard</h1>
              <p className="text-sm opacity-60">{tableName}</p>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <CircularProgress score={overallScore} />
            
            <div className="flex-1">
              <div 
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium mb-3"
                style={{ 
                  background: `${scoreColor}20`,
                  color: scoreColor,
                  border: `1px solid ${scoreColor}40`,
                }}
              >
                <TrendingUp size={14} />
                {scoreLabel}
              </div>
              
              <p className="text-sm opacity-70 leading-relaxed">
                {hasData 
                  ? `This table scores ${overallScore}/100 across metadata completeness, data quality, lineage coverage, and governance. ${risks.length > 0 ? `Found ${risks.length} potential issue${risks.length === 1 ? "" : "s"} to review.` : "All systems look good!"}`
                  : "Open a SQL file to analyze table health metrics."
                }
              </p>
            </div>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 gap-4">
          {metrics.map((metric) => (
            <MetricCard key={metric.name} metric={metric} />
          ))}
        </div>

        {/* Risk Section */}
        {risks.length > 0 && (
          <div className="glass-panel rounded-2xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <Activity size={18} className="text-orange-400" />
              <h2 className="font-semibold">Risk Analysis</h2>
              <span 
                className="ml-auto px-2 py-0.5 rounded-full text-xs font-medium"
                style={{ background: "rgba(239,68,68,0.2)", color: "#ef4444" }}
              >
                {risks.length} issue{risks.length === 1 ? "" : "s"}
              </span>
            </div>
            
            <div className="space-y-3">
              {risks.map((risk, index) => (
                <RiskCard key={index} risk={risk} />
              ))}
            </div>
          </div>
        )}

        {/* Quick Actions */}
        {hasData && (
          <div className="glass-panel rounded-2xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <Zap size={18} className="text-blue-400" />
              <h2 className="font-semibold">Quick Actions</h2>
            </div>
            
            <div className="flex flex-wrap gap-3">
              <button 
                className="px-4 py-2 rounded-lg text-sm font-medium transition-all hover:scale-105"
                style={{ 
                  background: "rgba(99,102,241,0.2)",
                  border: "1px solid rgba(99,102,241,0.3)",
                }}
              >
                View Full Metadata
              </button>
              <button 
                className="px-4 py-2 rounded-lg text-sm font-medium transition-all hover:scale-105"
                style={{ 
                  background: "rgba(16,185,129,0.2)",
                  border: "1px solid rgba(16,185,129,0.3)",
                }}
              >
                Check Quality Tests
              </button>
              <button 
                className="px-4 py-2 rounded-lg text-sm font-medium transition-all hover:scale-105"
                style={{ 
                  background: "rgba(245,158,11,0.2)",
                  border: "1px solid rgba(245,158,11,0.3)",
                }}
              >
                Explore Lineage
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
