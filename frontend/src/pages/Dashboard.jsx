import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { API_BASE } from '../context/AuthContext';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  LineChart, 
  Line, 
  PieChart, 
  Pie, 
  Cell, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend 
} from 'recharts';
import { 
  Send, 
  Mic, 
  MicOff, 
  Terminal, 
  Table, 
  BarChart3, 
  BookOpen, 
  Info, 
  Copy, 
  Check, 
  Save, 
  Sparkles,
  History,
  AlertCircle,
  FolderPlus,
  Play
} from 'lucide-react';

const CHART_COLORS = ['#3b82f6', '#10b981', '#6366f1', '#f59e0b', '#ec4899', '#8b5cf6'];

export default function Dashboard({ activeDataset, rerunResult, clearRerunResult }) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Rerun or active analysis state
  const [pipelineData, setPipelineData] = useState(null);
  const [activeTab, setActiveTab] = useState('visuals'); // visuals | results | sql | insights | explain
  const [copied, setCopied] = useState(false);
  
  // Save report dialog
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [reportTitle, setReportTitle] = useState('');
  const [isSavingReport, setIsSavingReport] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Voice recording states
  const [isRecording, setIsRecording] = useState(false);
  const [recordDuration, setRecordDuration] = useState(0);
  const recordInterval = useRef(null);

  // If rerun result is passed from QueryHistory, load it immediately
  useEffect(() => {
    if (rerunResult) {
      setPipelineData(rerunResult);
      setActiveTab('visuals');
      clearRerunResult(); // Reset rerun triggers in parent
    }
  }, [rerunResult]);

  // Suggested Prompts
  const suggestedPrompts = [
    { label: 'Show top 5 registrations by city', query: 'Show top 5 cities by registrations' },
    { label: 'Hindi: Subse zyada users kis category me hain', query: 'Sabse zyada registrations kis city me hain' },
    { label: 'Hinglish: Delhi ke premium users kitne hain', query: 'Delhi ke premium users kitne hain' }
  ];

  // Voice handler
  const handleToggleVoice = () => {
    if (isRecording) {
      clearInterval(recordInterval.current);
      setIsRecording(false);
      // Simulate recognized transcription
      setQuestion('Delhi ke premium users kitne hain');
    } else {
      setIsRecording(true);
      setRecordDuration(0);
      recordInterval.current = setInterval(() => {
        setRecordDuration(prev => prev + 1);
      }, 1000);
    }
  };

  useEffect(() => {
    return () => clearInterval(recordInterval.current);
  }, []);

  const handleAskQuestion = async (e, customQuery = '') => {
    if (e) e.preventDefault();
    const queryText = customQuery || question;
    if (!queryText.trim() || !activeDataset) return;

    setLoading(true);
    setError('');
    setPipelineData(null);
    if (!customQuery) setQuestion('');

    try {
      const res = await axios.post(`${API_BASE}/queries/ask`, {
        datasetId: activeDataset._id,
        question: queryText
      });
      setPipelineData(res.data);
      // Switch to visualization tab or results tab based on chart choice
      if (res.data.visualization?.chartType !== 'none') {
        setActiveTab('visuals');
      } else {
        setActiveTab('results');
      }
    } catch (err) {
      console.error('Pipeline error:', err);
      setError(err.response?.data?.message || err.response?.data?.error || 'Analytics Pipeline compilation failed.');
      // If there is SQL query available in error payload, allow viewing SQL
      if (err.response?.data?.generatedSQL) {
        setPipelineData({
          generatedSQL: err.response.data.generatedSQL,
          executionResult: { rows: [], count: 0 },
          visualization: { chartType: 'none' },
          insights: 'SQL syntax or execution failed.',
          explanation: 'SQL could not execute.'
        });
        setActiveTab('sql');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCopySQL = () => {
    if (!pipelineData?.generatedSQL) return;
    navigator.clipboard.writeText(pipelineData.generatedSQL);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveReport = async () => {
    if (!reportTitle.trim() || !pipelineData) return;
    setIsSavingReport(true);
    try {
      await axios.post(`${API_BASE}/reports`, {
        datasetId: activeDataset._id,
        title: reportTitle.trim(),
        question: pipelineData.question || 'Custom analysis',
        generatedSQL: pipelineData.generatedSQL,
        chartType: pipelineData.visualization?.chartType || 'none',
        insights: pipelineData.insights,
        explanation: pipelineData.explanation
      });
      setSaveSuccess(true);
      setTimeout(() => {
        setShowSaveModal(false);
        setSaveSuccess(false);
        setReportTitle('');
      }, 1500);
    } catch (err) {
      alert(`Save failed: ${err.message}`);
    } finally {
      setIsSavingReport(false);
    }
  };

  // Recharts Helper
  const renderChart = () => {
    if (!pipelineData?.executionResult?.rows || pipelineData.executionResult.rows.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center h-full text-zinc-400 text-xs py-12">
          No data returned to plot.
        </div>
      );
    }

    const { chartType, xAxisKey, yAxisKeys } = pipelineData.visualization;
    const rows = pipelineData.executionResult.rows;

    if (chartType === 'none' || !xAxisKey || !yAxisKeys || yAxisKeys.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center h-full text-zinc-400 text-xs py-12 bg-zinc-50 border border-zinc-200 border-dashed rounded-md">
          <Info className="h-6 w-6 text-zinc-300 mb-2" />
          <span>Tabular layout chosen. Switch to "Results Table" to view.</span>
          <span className="text-[10px] text-zinc-400 mt-1">Chosen visualization: {chartType}</span>
        </div>
      );
    }

    // Basic layout for Chart components
    const commonComponents = [
      <CartesianGrid key="grid" strokeDasharray="3 3" stroke="#f1f5f9" />,
      <XAxis key="xaxis" dataKey={xAxisKey} tick={{ fill: '#888888', fontSize: 10 }} tickLine={false} axisLine={false} />,
      <YAxis key="yaxis" tick={{ fill: '#888888', fontSize: 10 }} tickLine={false} axisLine={false} />,
      <Tooltip key="tooltip" contentStyle={{ backgroundColor: '#ffffff', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: 11 }} />,
      <Legend key="legend" wrapperStyle={{ fontSize: 10, paddingTop: 10 }} />
    ];

    switch (chartType) {
      case 'bar':
        return (
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={rows} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              {commonComponents}
              {yAxisKeys.map((key, idx) => (
                <Bar key={key} dataKey={key} fill={CHART_COLORS[idx % CHART_COLORS.length]} radius={[4, 4, 0, 0]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        );
      case 'line':
        return (
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={rows} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              {commonComponents}
              {yAxisKeys.map((key, idx) => (
                <Line key={key} type="monotone" dataKey={key} stroke={CHART_COLORS[idx % CHART_COLORS.length]} strokeWidth={2} dot={{ r: 3 }} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        );
      case 'area':
        return (
          <ResponsiveContainer width="100%" height={320}>
            <AreaChart data={rows} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              {commonComponents}
              {yAxisKeys.map((key, idx) => (
                <Area key={key} type="monotone" dataKey={key} fill={CHART_COLORS[idx % CHART_COLORS.length]} stroke={CHART_COLORS[idx % CHART_COLORS.length]} fillOpacity={0.1} strokeWidth={2} />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        );
      case 'pie':
        const pieKey = yAxisKeys[0];
        return (
          <ResponsiveContainer width="100%" height={320}>
            <PieChart>
              <Pie
                data={rows}
                dataKey={pieKey}
                nameKey={xAxisKey}
                cx="50%"
                cy="50%"
                outerRadius={80}
                label={{ fontSize: 10, fill: '#64748b' }}
              >
                {rows.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: 11 }} />
              <Legend wrapperStyle={{ fontSize: 10 }} />
            </PieChart>
          </ResponsiveContainer>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col gap-6 h-full">
      {/* Active dataset warning banner */}
      {!activeDataset && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 shadow-xs">
          <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold font-display">No Active Dataset Loaded</p>
            <p className="text-[11px] text-amber-700 leading-relaxed">
              To query, please upload a CSV or SQLite database from the <strong className="font-semibold">Upload Dataset</strong> tab.
              Once uploaded, select it to ask business questions.
            </p>
          </div>
        </div>
      )}

      {/* Main Workspace Layout */}
      {activeDataset && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 flex-1">
          {/* LEFT PANEL: Conversation and input */}
          <div className="flex flex-col rounded-lg border border-zinc-200 bg-white p-5 shadow-xs h-[calc(100vh-180px)] overflow-hidden">
            {/* Panel Header */}
            <div className="border-b border-zinc-100 pb-3 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-zinc-600" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">AI Analytics Sandbox</h2>
              </div>
              <span className="inline-flex items-center gap-1 rounded bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-600">
                Sandbox Mode
              </span>
            </div>

            {/* Chat History View (Conversation Area) */}
            <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
              {pipelineData ? (
                <div className="space-y-4">
                  {/* User Question */}
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-lg bg-zinc-100 px-3.5 py-2 text-xs text-zinc-900 border border-zinc-200">
                      {pipelineData.question || 'Custom executed query'}
                    </div>
                  </div>

                  {/* AI Response Metadata card */}
                  <div className="flex justify-start">
                    <div className="max-w-[90%] rounded-lg border border-zinc-200 bg-white p-3.5 space-y-2.5 text-xs text-zinc-800">
                      <div className="flex items-center gap-1.5 font-semibold text-zinc-800 text-[11px] border-b border-zinc-100 pb-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-zinc-500" />
                        <span>Query Translated & Executed</span>
                      </div>
                      <p className="text-zinc-600 leading-relaxed">
                        Converted question to SQL and successfully queried SQLite database in 
                        <strong> {pipelineData.executionResult?.duration || 0}ms</strong> returning 
                        <strong> {pipelineData.executionResult?.count || 0} rows</strong>.
                      </p>
                      
                      {/* Interactive tab navigation selector (helper inside bubble) */}
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button 
                          onClick={() => setActiveTab('visuals')}
                          className={`rounded px-2 py-1 text-[10px] font-semibold transition-all border ${
                            activeTab === 'visuals' 
                              ? 'bg-zinc-900 text-white border-zinc-900' 
                              : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100'
                          }`}
                        >
                          Visuals
                        </button>
                        <button 
                          onClick={() => setActiveTab('results')}
                          className={`rounded px-2 py-1 text-[10px] font-semibold transition-all border ${
                            activeTab === 'results' 
                              ? 'bg-zinc-900 text-white border-zinc-900' 
                              : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100'
                          }`}
                        >
                          Rows
                        </button>
                        <button 
                          onClick={() => setActiveTab('insights')}
                          className={`rounded px-2 py-1 text-[10px] font-semibold transition-all border ${
                            activeTab === 'insights' 
                              ? 'bg-zinc-900 text-white border-zinc-900' 
                              : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100'
                          }`}
                        >
                          Insights
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center space-y-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-50 border border-zinc-200 text-zinc-400">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-zinc-800">Ask Your Database Anything</h3>
                    <p className="max-w-[280px] text-[10px] text-zinc-400 mt-1 leading-normal">
                      Input questions in English, Hindi, or Hinglish. We will generate SQL, execute it on SQLite, and summarize results.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Error Message */}
            {error && (
              <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-150 bg-red-50 p-3 text-xs text-red-700 shrink-0">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <span className="font-bold">Execution Failed</span>
                  <p className="text-[11px] leading-relaxed text-red-600">{error}</p>
                </div>
              </div>
            )}

            {/* Suggested prompts list */}
            {!pipelineData && !loading && (
              <div className="mb-4 space-y-1.5 shrink-0">
                <span className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">Suggested Prompts</span>
                <div className="flex flex-col gap-1">
                  {suggestedPrompts.map((p, idx) => (
                    <button
                      key={idx}
                      onClick={(e) => handleAskQuestion(e, p.query)}
                      className="text-left rounded-md border border-zinc-150 bg-zinc-50/50 hover:bg-zinc-50 py-1.5 px-3 text-[10px] text-zinc-600 transition-all truncate"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Voice Recording Overlay status */}
            {isRecording && (
              <div className="mb-3 flex items-center justify-between rounded-lg border border-red-200 bg-red-50/80 p-2.5 text-xs text-red-700 animate-pulse shrink-0">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-red-600"></span>
                  <span className="font-medium">Listening to Voice Query...</span>
                </div>
                <span className="font-mono text-[10px]">
                  0:{recordDuration.toString().padStart(2, '0')}
                </span>
              </div>
            )}

            {/* Input Box Area */}
            <form onSubmit={handleAskQuestion} className="relative mt-auto shrink-0 flex items-center gap-2 border border-zinc-200 rounded-md p-1.5 bg-zinc-50 focus-within:border-zinc-400 focus-within:bg-white transition-all">
              {/* Mic Icon */}
              <button
                type="button"
                onClick={handleToggleVoice}
                title={isRecording ? 'Stop Recording' : 'Voice Query'}
                className={`rounded p-2 transition-all ${
                  isRecording 
                    ? 'bg-red-600 text-white animate-bounce' 
                    : 'text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700'
                }`}
              >
                {isRecording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>

              {/* Text Input */}
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={isRecording ? 'Transcription will appear here...' : 'Ask top registrations by city, category etc...'}
                disabled={loading}
                className="flex-1 bg-transparent text-xs text-zinc-900 outline-none placeholder-zinc-400 border-none px-2 py-1.5"
              />

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading || !question.trim()}
                className="rounded bg-zinc-900 p-2 text-white hover:bg-zinc-800 transition-all disabled:bg-zinc-200 disabled:text-zinc-400"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>

          {/* RIGHT PANEL: Results display */}
          <div className="flex flex-col rounded-lg border border-zinc-200 bg-white p-5 shadow-xs h-[calc(100vh-180px)] overflow-hidden">
            {/* Tabs Header */}
            <div className="border-b border-zinc-200 bg-zinc-50/50 p-2 -mx-5 -mt-5 flex items-center justify-between shrink-0">
              <div className="flex overflow-x-auto">
                {[
                  { id: 'visuals', label: 'Visualization', icon: BarChart3 },
                  { id: 'results', label: 'Results Grid', icon: Table },
                  { id: 'sql', label: 'Generated SQL', icon: Terminal },
                  { id: 'insights', label: 'Business Insights', icon: BookOpen },
                  { id: 'explain', label: 'Explain SQL', icon: Info }
                ].map(tab => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex items-center gap-1 border-b-2 px-3.5 py-2 text-xs font-semibold transition-all -mb-2 ${
                        activeTab === tab.id
                          ? 'border-zinc-950 text-zinc-900'
                          : 'border-transparent text-zinc-400 hover:text-zinc-600'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Save Report Trigger */}
              {pipelineData && (
                <button
                  onClick={() => setShowSaveModal(true)}
                  className="mr-2 flex items-center gap-1 rounded bg-zinc-900 hover:bg-zinc-800 text-white text-[10px] font-semibold py-1 px-2.5 transition-all shadow-xs"
                >
                  <Save className="h-3 w-3" />
                  Save Report
                </button>
              )}
            </div>

            {/* Tabs content box */}
            <div className="flex-1 overflow-y-auto py-5 pr-1">
              {loading ? (
                <div className="flex flex-col items-center justify-center h-full text-center py-12 text-zinc-400 text-xs">
                  <div className="h-6 w-6 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin mb-3"></div>
                  <span>Running pipeline layers: translating language, generating and safety-checking SQL, running queries, picking charts, generating insights...</span>
                </div>
              ) : pipelineData ? (
                <>
                  {activeTab === 'visuals' && (
                    <div className="space-y-4">
                      {pipelineData.visualization?.reason && (
                        <div className="rounded border border-zinc-150 p-2.5 bg-zinc-50 text-[10px] text-zinc-500 leading-relaxed">
                          <strong>AI Visualization Choice:</strong> {pipelineData.visualization.reason}
                        </div>
                      )}
                      <div className="flex items-center justify-center p-2 border border-zinc-200 rounded-lg bg-white shadow-xs">
                        {renderChart()}
                      </div>
                    </div>
                  )}

                  {activeTab === 'results' && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[10px] text-zinc-400 uppercase tracking-wider font-semibold">
                        <span>Query Results ({pipelineData.executionResult?.count || 0} rows)</span>
                        <span>Time: {pipelineData.executionResult?.duration || 0}ms</span>
                      </div>
                      
                      {pipelineData.executionResult?.rows && pipelineData.executionResult.rows.length > 0 ? (
                        <div className="border border-zinc-200 rounded-md overflow-x-auto max-h-96">
                          <table className="min-w-full text-left text-xs whitespace-nowrap">
                            <thead className="bg-zinc-50 text-zinc-500 border-b border-zinc-200 sticky top-0">
                              <tr>
                                {Object.keys(pipelineData.executionResult.rows[0]).map((key, idx) => (
                                  <th key={idx} className="px-4 py-2.5 font-medium">{key}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-200 text-zinc-700">
                              {pipelineData.executionResult.rows.map((row, rowIdx) => (
                                <tr key={rowIdx} className="hover:bg-zinc-50/50">
                                  {Object.values(row).map((val, colIdx) => (
                                    <td key={colIdx} className="px-4 py-2">
                                      {val !== null ? String(val) : <span className="text-zinc-300 italic">null</span>}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p className="text-xs text-zinc-500 py-6 text-center">Empty query result set.</p>
                      )}
                    </div>
                  )}

                  {activeTab === 'sql' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">SQLite Compatible Statement</span>
                        <button
                          onClick={handleCopySQL}
                          className="flex items-center gap-1 text-[10px] text-zinc-500 hover:text-zinc-900 border border-zinc-200 bg-white py-1 px-2.5 rounded transition-all"
                        >
                          {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                          {copied ? 'Copied' : 'Copy'}
                        </button>
                      </div>

                      <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-4 font-mono text-xs text-zinc-200 overflow-x-auto shadow-inner leading-relaxed">
                        <pre><code>{pipelineData.generatedSQL}</code></pre>
                      </div>
                    </div>
                  )}

                  {activeTab === 'insights' && (
                    <div className="prose prose-zinc max-w-none text-xs text-zinc-700 leading-relaxed space-y-2.5 p-4 border border-zinc-200 bg-zinc-50/30 rounded-lg">
                      {pipelineData.insights ? (
                        pipelineData.insights.split('\n').map((line, idx) => (
                          <p key={idx}>{line}</p>
                        ))
                      ) : (
                        <p className="text-zinc-400 italic">No business insights generated.</p>
                      )}
                    </div>
                  )}

                  {activeTab === 'explain' && (
                    <div className="prose prose-zinc max-w-none text-xs text-zinc-700 leading-relaxed space-y-2.5 p-4 border border-zinc-200 bg-zinc-50/30 rounded-lg">
                      {pipelineData.explanation ? (
                        pipelineData.explanation.split('\n').map((line, idx) => (
                          <p key={idx}>{line}</p>
                        ))
                      ) : (
                        <p className="text-zinc-400 italic">No SQL explanation generated.</p>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center py-12 text-zinc-400 text-xs">
                  <Terminal className="h-7 w-7 text-zinc-300 mb-2" />
                  <span>Submit questions in the left panel to execute and inspect analytical results.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Save Report Modal Dialog */}
      {showSaveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-6 shadow-md space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-zinc-800 font-display">Save Analytical Report</h3>
              <p className="text-[11px] text-zinc-400 mt-1">This report will be archived under your Saved Reports dashboard.</p>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-500">Report Title</label>
              <input
                type="text"
                placeholder="E.g., Registrations Performance by City"
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                className="w-full rounded-md border border-zinc-200 px-3 py-1.5 text-xs text-zinc-800 outline-none focus:border-zinc-500"
              />
            </div>

            {saveSuccess ? (
              <div className="flex items-center gap-2 rounded bg-emerald-50 text-emerald-700 text-xs p-2.5">
                <Check className="h-4 w-4 shrink-0" />
                <span>Report successfully saved to your dashboard!</span>
              </div>
            ) : (
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  onClick={() => setShowSaveModal(false)}
                  className="rounded border border-zinc-200 bg-white py-1.5 px-3 text-xs text-zinc-700 hover:bg-zinc-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveReport}
                  disabled={isSavingReport || !reportTitle.trim()}
                  className="rounded bg-zinc-900 py-1.5 px-4 text-xs font-semibold text-white hover:bg-zinc-800 transition-colors disabled:bg-zinc-200 disabled:text-zinc-400"
                >
                  {isSavingReport ? 'Saving...' : 'Save'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
