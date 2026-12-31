"use client";

import * as React from "react";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileJson,
  FileText,
  Search,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { UpgradeModal, type UpgradeModalInfo } from "@/components/upgrade-modal";
import { formatDateTime } from "@/lib/utils";
import { toast } from "sonner";

export interface TrackerApplicationDto {
  id: string;
  status: string;
  method: string;
  notes: string;
  tailoredCoverLetter: string;
  recruiterNote: string;
  appliedAt: string | null;
  updatedAt: string;
  job: {
    id: string;
    title: string;
    company: string;
    location: string;
    workMode: string;
    source: string;
    applyUrl: string;
    matchScore: number;
  };
}

export interface TrackerCountsDto {
  totalResumes: number;
  totalMatched: number;
  totalApproved: number;
  applied: number;
  inProgress: number;
  queued: number;
  manualRequired: number;
  skipped: number;
  failed: number;
}

function statusVariant(status: string): "success" | "warning" | "destructive" | "default" | "secondary" {
  switch (status) {
    case "APPLIED":
      return "success";
    case "MANUAL_REQUIRED":
      return "warning";
    case "FAILED":
      return "destructive";
    case "IN_PROGRESS":
      return "default";
    default:
      return "secondary";
  }
}

export function ApplicationsTracker({
  applications,
  counts,
}: {
  applications: TrackerApplicationDto[];
  counts: TrackerCountsDto;
}) {
  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [selected, setSelected] = React.useState<TrackerApplicationDto | null>(null);
  const [upgradeInfo, setUpgradeInfo] = React.useState<UpgradeModalInfo>({ open: false });

  const handleExport = async (format: "csv" | "json") => {
    try {
      const res = await fetch(`/api/applications/export?format=${format}`);
      if (res.status === 402) {
        const data = await res.json();
        setUpgradeInfo({
          open: true,
          feature: data.feature ?? "exportData",
          limit: data.limit,
          used: data.used,
          message: data.error,
        });
        return;
      }
      if (!res.ok) {
        toast.error("Export failed. Please try again.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `jobpilot-applications.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${format.toUpperCase()} successfully`);
    } catch {
      toast.error("Network error during export.");
    }
  };

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return applications.filter((a) => {
      if (statusFilter !== "ALL" && a.status !== statusFilter) return false;
      if (
        q &&
        !`${a.job.company} ${a.job.title} ${a.job.source} ${a.notes}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [applications, query, statusFilter]);

  const kpis = [
    { label: "Total Resumes", value: counts.totalResumes, color: "text-foreground" },
    { label: "Jobs Matched", value: counts.totalMatched, color: "text-primary" },
    { label: "Approved", value: counts.totalApproved, color: "text-sky-600 dark:text-sky-400" },
    { label: "Companies Applied", value: counts.applied, color: "text-emerald-600 dark:text-emerald-400" },
    { label: "Manual Action", value: counts.manualRequired, color: "text-amber-600 dark:text-amber-400" },
    {
      label: "Skipped / Failed",
      value: counts.skipped + counts.failed,
      color: "text-rose-600 dark:text-rose-400",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Applied Tracker</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Full history of every company, role, status, match score, and tailored cover letter snapshot.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" className="min-h-[42px]" onClick={() => void handleExport("csv")}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
          <Button variant="outline" size="sm" className="min-h-[42px]" onClick={() => void handleExport("json")}>
            <FileJson className="h-4 w-4" /> Export JSON
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpis.map((kpi) => (
          <Card key={kpi.label}>
            <CardContent className="p-4">
              <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
                {kpi.label}
              </p>
              <p className={`text-2xl font-bold tabular-nums mt-1 ${kpi.color}`}>{kpi.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            className="pl-9"
            placeholder="Search company, role, source, or notes…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-11 rounded-xl border border-input bg-background px-3.5 text-sm font-medium"
        >
          <option value="ALL">All Statuses</option>
          <option value="APPLIED">Applied</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="QUEUED">Queued</option>
          <option value="MANUAL_REQUIRED">Needs Manual Action</option>
          <option value="SKIPPED">Skipped</option>
          <option value="FAILED">Failed</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-2">
            <CheckCircle2 className="h-10 w-10 text-muted-foreground mx-auto opacity-60" />
            <p className="font-semibold">No applications recorded yet</p>
            <p className="text-sm text-muted-foreground">
              Launch the Sequential Apply Queue to track every application here automatically.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden md:block overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-secondary/50 border-b border-border text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="text-left font-semibold px-4 py-3">Company & Role</th>
                    <th className="text-left font-semibold px-4 py-3">Source</th>
                    <th className="text-left font-semibold px-4 py-3">Match</th>
                    <th className="text-left font-semibold px-4 py-3">Status</th>
                    <th className="text-left font-semibold px-4 py-3">Method</th>
                    <th className="text-left font-semibold px-4 py-3">Timestamp</th>
                    <th className="text-right font-semibold px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((app) => (
                    <tr key={app.id} className="hover:bg-secondary/20 transition-colors">
                      <td className="px-4 py-3.5 max-w-[260px]">
                        <p className="font-semibold truncate">{app.job.company}</p>
                        <p className="text-xs text-muted-foreground truncate">{app.job.title}</p>
                        {app.notes && (
                          <p className="text-[11px] text-primary/90 truncate mt-0.5">{app.notes}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant="info">{app.job.source}</Badge>
                      </td>
                      <td className="px-4 py-3.5 font-semibold tabular-nums">
                        {app.job.matchScore}%
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant={statusVariant(app.status)}>
                          {app.status.replace("_", " ")}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground">
                        {app.method === "PLAYWRIGHT_ASSISTED" ? "Assisted" : "Guided"}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground whitespace-nowrap">
                        {formatDateTime(app.appliedAt ?? app.updatedAt)}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-1">
                        {app.tailoredCoverLetter && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelected(app)}
                          >
                            <FileText className="h-3.5 w-3.5" /> Letter
                          </Button>
                        )}
                        <a
                          href={app.job.applyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center h-9 w-9 rounded-lg hover:bg-secondary"
                          aria-label={`Open ${app.job.company} application`}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile Card List */}
          <div className="md:hidden space-y-3">
            {filtered.map((app) => (
              <Card key={app.id}>
                <CardContent className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{app.job.company}</p>
                      <p className="text-xs text-muted-foreground truncate">{app.job.title}</p>
                    </div>
                    <Badge variant={statusVariant(app.status)}>
                      {app.status.replace("_", " ")}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="info">{app.job.source}</Badge>
                    <span className="font-semibold text-foreground">{app.job.matchScore}% match</span>
                    <span>• {formatDateTime(app.appliedAt ?? app.updatedAt)}</span>
                  </div>
                  {app.notes && <p className="text-xs text-primary">{app.notes}</p>}
                  <div className="flex items-center justify-between pt-2 border-t border-border">
                    <a
                      href={app.job.applyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-primary inline-flex items-center gap-1"
                    >
                      Open Link <ExternalLink className="h-3 w-3" />
                    </a>
                    {app.tailoredCoverLetter && (
                      <Button variant="ghost" size="sm" onClick={() => setSelected(app)}>
                        <FileText className="h-3.5 w-3.5" /> View Letter
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* Cover Letter Snapshot Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <Card
            className="w-full max-w-xl max-h-[85vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div>
                <CardTitle>{selected.job.company}</CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">{selected.job.title}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setSelected(null)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                  Tailored Cover Letter Snapshot
                </p>
                <pre className="whitespace-pre-wrap font-sans text-sm bg-secondary/40 rounded-xl p-4 border border-border leading-relaxed">
                  {selected.tailoredCoverLetter}
                </pre>
              </div>
              {selected.recruiterNote && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Recruiter Intro Note
                  </p>
                  <p className="text-sm text-muted-foreground">{selected.recruiterNote}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
      <UpgradeModal info={upgradeInfo} onClose={() => setUpgradeInfo({ open: false })} />
    </div>
  );
}
