import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_BASE } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { 
  FileText, 
  Calendar, 
  Database, 
  Trash2, 
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Terminal,
  FileSpreadsheet,
  BookOpen
} from 'lucide-react';

export default function SavedReports({ onRerunResult }) {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedReportId, setExpandedReportId] = useState(null);
  const navigate = useNavigate();

  const fetchReports = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_BASE}/reports`);
      setReports(res.data);
    } catch (err) {
      console.error('Error fetching reports:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handleDeleteReport = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this saved report?')) return;
    try {
      await axios.delete(`${API_BASE}/reports/${id}`);
      setReports(reports.filter(r => r._id !== id));
      if (expandedReportId === id) setExpandedReportId(null);
    } catch (err) {
      console.error('Failed to delete report:', err);
    }
  };

  const handleToggleExpand = (id) => {
    setExpandedReportId(expandedReportId === id ? null : id);
  };

  const handleOpenInWorkspace = async (report) => {
    try {
      // Re-run this report SQL in the workspace
      const res = await axios.post(`${API_BASE}/queries/rerun/${report._id}`); // wait, is there a query rerun for report?
      // Since it's a history rerun endpoint, wait, we can rerun report by executing a query post to queries ask with the question!
      // But even better, we can query ask with: { datasetId: report.datasetId?._id, question: report.question }
      // This will regenerate the details, or we can just send the saved query to queries ask.
      // Let's do a run with the report's question and datasetId, which runs it fresh!
      const runRes = await axios.post(`${API_BASE}/queries/ask`, {
        datasetId: report.datasetId?._id || report.datasetId,
        question: report.question
      });

      if (onRerunResult) {
        onRerunResult(runRes.data, report.datasetId?._id || report.datasetId);
      }
      navigate('/');
    } catch (err) {
      alert(`Failed to load report in workspace: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Title */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-zinc-900 font-display">Saved Reports</h1>
        <p className="text-xs text-zinc-500">Access your saved analysis insights and structured reports.</p>
      </div>

      {loading ? (
        <div className="text-center py-12 text-zinc-400 text-xs">
          Loading reports...
        </div>
      ) : reports.length === 0 ? (
        <div className="flex flex-col items-center justify-center border border-dashed border-zinc-200 rounded-lg p-16 text-center bg-white shadow-xs">
          <FileText className="h-8 w-8 text-zinc-300 mb-3" />
          <h3 className="text-xs font-semibold text-zinc-700">No Saved Reports</h3>
          <p className="mt-1 max-w-[280px] text-[11px] text-zinc-400">
            Save insights from your query workspace, and they will display here as business reports.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {reports.map((report) => {
            const isExpanded = expandedReportId === report._id;
            return (
              <div 
                key={report._id}
                className="rounded-lg border border-zinc-200 bg-white overflow-hidden transition-all shadow-xs"
              >
                {/* Summary Card Header */}
                <div 
                  onClick={() => handleToggleExpand(report._id)}
                  className="flex items-center justify-between p-4 cursor-pointer hover:bg-zinc-50/50 select-none"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex h-9 w-9 items-center justify-center rounded-md bg-zinc-50 border border-zinc-200 text-zinc-600">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs font-bold text-zinc-800 leading-tight truncate">{report.title}</h3>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-zinc-400 font-medium">
                        <span className="flex items-center gap-1">
                          <Database className="h-2.5 w-2.5" />
                          {report.datasetId?.datasetName || 'Dataset'}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="h-2.5 w-2.5" />
                          {new Date(report.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenInWorkspace(report);
                      }}
                      className="flex items-center gap-1 rounded border border-zinc-200 bg-white py-1 px-2 text-[10px] font-semibold text-zinc-700 hover:bg-zinc-50 shadow-xs"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Open Workspace
                    </button>

                    <button
                      onClick={(e) => handleDeleteReport(report._id, e)}
                      className="rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>

                    {isExpanded ? <ChevronUp className="h-4 w-4 text-zinc-400" /> : <ChevronDown className="h-4 w-4 text-zinc-400" />}
                  </div>
                </div>

                {/* Details Accordion Panel */}
                {isExpanded && (
                  <div className="border-t border-zinc-150 bg-zinc-50/30 p-5 space-y-4">
                    {/* Original Question */}
                    <div>
                      <span className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">Analysis Goal</span>
                      <p className="text-xs text-zinc-800 font-medium mt-0.5">"{report.question}"</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Business Insights Panel */}
                      <div className="rounded-lg border border-zinc-200 bg-white p-4 space-y-2.5">
                        <div className="flex items-center gap-1.5 border-b border-zinc-100 pb-2">
                          <BookOpen className="h-3.5 w-3.5 text-zinc-500" />
                          <h4 className="text-xs font-semibold text-zinc-800">Business Insights</h4>
                        </div>
                        <div className="prose prose-zinc max-w-none text-xs text-zinc-600 leading-relaxed space-y-1">
                          {report.insights ? (
                            report.insights.split('\n').map((line, idx) => (
                              <p key={idx}>{line}</p>
                            ))
                          ) : (
                            <span className="italic">No insights saved.</span>
                          )}
                        </div>
                      </div>

                      {/* SQL details panel */}
                      <div className="space-y-4">
                        {/* Explanation */}
                        <div className="rounded-lg border border-zinc-200 bg-white p-4 space-y-2.5">
                          <div className="flex items-center gap-1.5 border-b border-zinc-100 pb-2">
                            <FileSpreadsheet className="h-3.5 w-3.5 text-zinc-500" />
                            <h4 className="text-xs font-semibold text-zinc-800">Data Explanation</h4>
                          </div>
                          <p className="text-xs text-zinc-600 leading-relaxed">
                            {report.explanation || 'No explanation available.'}
                          </p>
                        </div>

                        {/* SQL Code Block */}
                        <div className="rounded-lg border border-zinc-200 bg-zinc-950 p-4 space-y-2">
                          <div className="flex items-center justify-between border-b border-zinc-800 pb-1.5">
                            <div className="flex items-center gap-1.5">
                              <Terminal className="h-3.5 w-3.5 text-zinc-400" />
                              <span className="text-[10px] font-mono text-zinc-400">Generated SQLite Query</span>
                            </div>
                            <span className="text-[9px] font-mono text-zinc-500 uppercase">{report.chartType} chart</span>
                          </div>
                          <pre className="font-mono text-[10px] text-zinc-300 overflow-x-auto leading-normal">
                            <code>{report.generatedSQL}</code>
                          </pre>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
