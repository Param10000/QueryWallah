import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { API_BASE } from '../context/AuthContext';
import { 
  Upload, 
  File, 
  CheckCircle2, 
  AlertCircle, 
  Trash2, 
  Eye, 
  ChevronRight, 
  Table, 
  GitMerge, 
  Info,
  Calendar,
  Layers
} from 'lucide-react';

export default function UploadDataset({ onDatasetChange }) {
  const [datasets, setDatasets] = useState([]);
  const [selectedDataset, setSelectedDataset] = useState(null);
  const [activeTab, setActiveTab] = useState('schema'); // schema | preview | relationships
  const [selectedTable, setSelectedTable] = useState('');
  const [tablePreviewData, setTablePreviewData] = useState([]);
  
  // Upload states
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [customName, setCustomName] = useState('');
  
  const fileInputRef = useRef(null);

  // Fetch datasets
  const fetchDatasets = async () => {
    try {
      const res = await axios.get(`${API_BASE}/datasets`);
      setDatasets(res.data);
      if (res.data.length > 0 && !selectedDataset) {
        // Set first dataset as default selected view
        handleSelectDataset(res.data[0]);
      }
    } catch (err) {
      console.error('Error fetching datasets:', err);
    }
  };

  useEffect(() => {
    fetchDatasets();
  }, []);

  const handleSelectDataset = (dataset) => {
    setSelectedDataset(dataset);
    
    // Set active workspace globally in parent App.jsx if hook/callback exists
    if (onDatasetChange) {
      onDatasetChange(dataset);
    }

    // Default to the first table in the schema
    const tables = Object.keys(dataset.schema?.tables || {});
    if (tables.length > 0) {
      setSelectedTable(tables[0]);
    } else {
      setSelectedTable('');
    }
    setTablePreviewData([]);
  };

  // Fetch table preview data from database using AI routes or custom lightweight endpoint
  // Since we already have query.routes.js which does SELECT, we can query "SELECT * FROM tableName LIMIT 8"
  // Let's implement that by making a call to `api/queries/ask` with simple prompt: "SELECT * FROM tableName LIMIT 8"
  // Wait, let's write a quick direct query runner or just use the query ask endpoint
  useEffect(() => {
    const fetchTablePreview = async () => {
      if (!selectedDataset || !selectedTable) return;
      try {
        const res = await axios.post(`${API_BASE}/queries/ask`, {
          datasetId: selectedDataset._id,
          question: `Show first 10 rows from "${selectedTable}"`
        });
        setTablePreviewData(res.data.executionResult?.rows || []);
      } catch (err) {
        console.error('Error fetching preview data:', err);
        setTablePreviewData([]);
      }
    };
    if (selectedDataset && selectedTable && activeTab === 'preview') {
      fetchTablePreview();
    }
  }, [selectedDataset, selectedTable, activeTab]);

  // Drag and drop handlers
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      uploadFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      uploadFile(e.target.files[0]);
    }
  };

  const uploadFile = async (file) => {
    const ext = file.name.split('.').pop().toLowerCase();
    if (ext !== 'csv' && ext !== 'sqlite' && ext !== 'db') {
      return setUploadError('Invalid file type. Only CSV or SQLite databases are supported.');
    }

    setUploadError('');
    setIsUploading(true);
    setUploadProgress(0);

    const formData = new FormData();
    formData.append('file', file);
    if (customName.trim()) {
      formData.append('datasetName', customName.trim());
    }

    try {
      const res = await axios.post(`${API_BASE}/datasets/upload`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        },
        onUploadProgress: (progressEvent) => {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(percent);
        }
      });

      // Clear states
      setCustomName('');
      setIsUploading(false);
      
      // Fetch latest and select the newly uploaded one
      await fetchDatasets();
      handleSelectDataset(res.data);
    } catch (err) {
      console.error('Upload failed:', err);
      setUploadError(err.response?.data?.error || 'Upload failed. Please try again.');
      setIsUploading(false);
    }
  };

  const handleDeleteDataset = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this dataset? This will permanently remove its SQLite file.')) {
      return;
    }

    try {
      await axios.delete(`${API_BASE}/datasets/${id}`);
      const updated = datasets.filter(d => d._id !== id);
      setDatasets(updated);
      
      if (selectedDataset && selectedDataset._id === id) {
        if (updated.length > 0) {
          handleSelectDataset(updated[0]);
        } else {
          setSelectedDataset(null);
          if (onDatasetChange) onDatasetChange(null);
        }
      }
    } catch (err) {
      console.error('Failed to delete dataset:', err);
    }
  };

  const tablesList = selectedDataset ? Object.keys(selectedDataset.schema?.tables || {}) : [];
  const activeColumns = selectedDataset && selectedTable ? (selectedDataset.schema?.tables[selectedTable] || []) : [];
  const relationships = selectedDataset?.schema?.relationships || [];

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-zinc-900 font-display">Dataset Workspace</h1>
        <p className="text-xs text-zinc-500">Upload, view schemas, and manage your isolated SQLite and CSV datasets.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left Side: Upload Zone & Dataset List */}
        <div className="space-y-6 lg:col-span-1">
          {/* Uploader Card */}
          <div className="rounded-lg border border-zinc-200 bg-white p-5 shadow-xs">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3">Upload Dataset</h3>
            
            <div className="space-y-3">
              <input 
                type="text" 
                placeholder="Custom dataset name (optional)" 
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                className="w-full rounded-md border border-zinc-200 px-2.5 py-1.5 text-xs outline-none focus:border-zinc-500"
              />

              <div
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current.click()}
                className={`relative flex flex-col items-center justify-center rounded-lg border-2 border-dashed py-8 px-4 text-center cursor-pointer transition-all ${
                  dragActive 
                    ? 'border-zinc-900 bg-zinc-50' 
                    : 'border-zinc-200 bg-white hover:border-zinc-400 hover:bg-zinc-50/50'
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".csv,.sqlite,.db"
                  className="hidden"
                />

                <Upload className="h-6 w-6 text-zinc-400 mb-2.5" />
                <p className="text-xs font-medium text-zinc-700">Drag & drop file here, or click to browse</p>
                <p className="mt-1 text-[10px] text-zinc-400">Supports CSV, SQLite (.sqlite, .db) up to 50MB</p>
              </div>
            </div>

            {/* Upload Progress */}
            {isUploading && (
              <div className="mt-4 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-medium text-zinc-500">
                  <span>Processing dataset...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                  <div 
                    className="h-full bg-zinc-900 transition-all duration-300" 
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Error Message */}
            {uploadError && (
              <div className="mt-4 flex items-start gap-2 rounded-md border border-red-100 bg-red-50 p-2.5 text-[11px] text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}
          </div>

          {/* Dataset list card */}
          <div className="rounded-lg border border-zinc-200 bg-white p-5 shadow-xs">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3">Your Datasets</h3>
            
            {datasets.length === 0 ? (
              <div className="text-center py-6 text-xs text-zinc-400">
                No datasets uploaded yet.
              </div>
            ) : (
              <div className="divide-y divide-zinc-100 max-h-72 overflow-y-auto pr-1">
                {datasets.map((d) => (
                  <div
                    key={d._id}
                    onClick={() => handleSelectDataset(d)}
                    className={`flex items-center justify-between py-2.5 px-2 -mx-2 rounded-md cursor-pointer transition-all ${
                      selectedDataset?._id === d._id 
                        ? 'bg-zinc-50 border-l-2 border-zinc-900 font-medium' 
                        : 'hover:bg-zinc-50/50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <File className={`h-4 w-4 shrink-0 ${selectedDataset?._id === d._id ? 'text-zinc-800' : 'text-zinc-400'}`} />
                      <div className="min-w-0">
                        <p className="text-xs text-zinc-800 truncate">{d.datasetName}</p>
                        <p className="text-[10px] text-zinc-400 uppercase">{d.fileType}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => handleDeleteDataset(d._id, e)}
                        className="rounded-md p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                        title="Delete dataset"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Schema viewer, relations & data preview */}
        <div className="lg:col-span-2">
          {selectedDataset ? (
            <div className="rounded-lg border border-zinc-200 bg-white shadow-xs overflow-hidden">
              {/* Card Header */}
              <div className="border-b border-zinc-200 bg-zinc-50/50 px-5 py-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-zinc-900">{selectedDataset.datasetName}</h2>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-zinc-400">
                      <span className="flex items-center gap-1">
                        <Layers className="h-3 w-3" />
                        {tablesList.length} Table{tablesList.length !== 1 ? 's' : ''} Detected
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        Uploaded {new Date(selectedDataset.uploadedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  {/* Table selector for multi-table datasets */}
                  {tablesList.length > 0 && (
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-medium text-zinc-500">Active Table:</label>
                      <select
                        value={selectedTable}
                        onChange={(e) => {
                          setSelectedTable(e.target.value);
                          setTablePreviewData([]);
                        }}
                        className="rounded-md border border-zinc-200 bg-white py-1 px-2 text-xs text-zinc-800 outline-none focus:border-zinc-400"
                      >
                        {tablesList.map(t => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Tabs */}
                <div className="mt-4 flex border-b border-zinc-200">
                  {[
                    { id: 'schema', label: 'Schema Viewer', icon: Table },
                    { id: 'preview', label: 'Dataset Preview', icon: Eye },
                    { id: 'relationships', label: 'Relationships', icon: GitMerge }
                  ].map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-1.5 border-b-2 px-4 py-2 text-xs font-medium transition-all -mb-px ${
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
              </div>

              {/* Tab Contents */}
              <div className="p-5">
                {activeTab === 'schema' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs text-zinc-400">
                      <Info className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                      <span>Schema definitions parsed directly from dataset file header.</span>
                    </div>

                    <div className="border border-zinc-200 rounded-md overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-zinc-50 text-zinc-500 border-b border-zinc-200">
                          <tr>
                            <th className="px-4 py-2.5 font-medium">Column Name</th>
                            <th className="px-4 py-2.5 font-medium">Data Type</th>
                            <th className="px-4 py-2.5 font-medium">Keys</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-200 text-zinc-700">
                          {activeColumns.map((col, idx) => (
                            <tr key={idx} className="hover:bg-zinc-50/50">
                              <td className="px-4 py-2.5 font-mono text-xs">{col.name}</td>
                              <td className="px-4 py-2.5">
                                <span className="inline-block rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-mono text-zinc-500">
                                  {col.type || 'TEXT'}
                                </span>
                              </td>
                              <td className="px-4 py-2.5">
                                {col.primaryKey && (
                                  <span className="text-[10px] font-bold text-amber-600 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-sm">
                                    PK
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {activeTab === 'preview' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        First 10 records
                      </span>
                    </div>

                    {tablePreviewData.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-zinc-400 bg-zinc-50 rounded-md">
                        <Layers className="h-6 w-6 text-zinc-300 mb-2 animate-pulse" />
                        <span>Querying sample data...</span>
                      </div>
                    ) : (
                      <div className="border border-zinc-200 rounded-md overflow-x-auto">
                        <table className="min-w-full text-left text-xs whitespace-nowrap">
                          <thead className="bg-zinc-50 text-zinc-500 border-b border-zinc-200">
                            <tr>
                              {activeColumns.map((col, idx) => (
                                <th key={idx} className="px-4 py-2.5 font-medium">{col.name}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-200 text-zinc-700">
                            {tablePreviewData.map((row, rowIdx) => (
                              <tr key={rowIdx} className="hover:bg-zinc-50/50">
                                {activeColumns.map((col, colIdx) => (
                                  <td key={colIdx} className="px-4 py-2">
                                    {row[col.name] !== null ? String(row[col.name]) : <span className="text-zinc-300 italic">null</span>}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'relationships' && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-xs text-zinc-400">
                      <GitMerge className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                      <span>Foreign key mappings found inside the database structure.</span>
                    </div>

                    {relationships.length === 0 ? (
                      <div className="text-center py-8 bg-zinc-50 border border-dashed border-zinc-200 rounded-md text-xs text-zinc-400">
                        No relationships detected for this database. (SQLite standard constraints need to be explicitly set).
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {relationships.map((rel, idx) => (
                          <div key={idx} className="flex flex-col gap-1.5 rounded-md border border-zinc-200 p-3 bg-zinc-50/50">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Relationship #{idx + 1}</span>
                            <div className="flex items-center gap-2 text-xs text-zinc-800">
                              <span className="font-mono bg-white px-1.5 py-0.5 rounded border border-zinc-200">
                                {rel.fromTable}.{rel.fromColumn}
                              </span>
                              <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
                              <span className="font-mono bg-white px-1.5 py-0.5 rounded border border-zinc-200">
                                {rel.toTable}.{rel.toColumn}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center border border-dashed border-zinc-200 rounded-lg p-16 text-center bg-white shadow-xs">
              <Layers className="h-8 w-8 text-zinc-300 mb-3" />
              <h3 className="text-xs font-semibold text-zinc-700">No Dataset Selected</h3>
              <p className="mt-1 max-w-[280px] text-[11px] text-zinc-400">
                Select an uploaded database from the sidebar list to inspect columns, inspect structures, and run previews.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
