import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_BASE } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { 
  Play, 
  Star, 
  Trash2, 
  Terminal, 
  Database,
  Calendar,
  Layers,
  Search,
  AlertCircle
} from 'lucide-react';

export default function QueryHistory({ onRerunResult }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterFavorite, setFilterFavorite] = useState(false);
  const navigate = useNavigate();

  const fetchHistory = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_BASE}/queries/history`);
      setHistory(res.data);
    } catch (err) {
      console.error('Error fetching history:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleToggleFavorite = async (id, e) => {
    e.stopPropagation();
    try {
      await axios.put(`${API_BASE}/queries/history/${id}/favorite`);
      // Update local state
      setHistory(history.map(item => 
        item._id === id ? { ...item, isFavorite: !item.isFavorite } : item
      ));
    } catch (err) {
      console.error('Failed to toggle favorite:', err);
    }
  };

  const handleDeleteHistory = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Delete this query history entry?')) return;
    try {
      await axios.delete(`${API_BASE}/queries/history/${id}`);
      setHistory(history.filter(item => item._id !== id));
    } catch (err) {
      console.error('Failed to delete history:', err);
    }
  };

  const handleRerun = async (item) => {
    try {
      // Set re-running status/loader
      const rerunBtn = document.getElementById(`rerun-btn-${item._id}`);
      if (rerunBtn) rerunBtn.innerText = 'Rerunning...';

      const res = await axios.post(`${API_BASE}/queries/rerun/${item._id}`);
      
      // Pass the rerun result back to the dashboard/App workspace
      if (onRerunResult) {
        onRerunResult(res.data, item.datasetId);
      }

      // Redirect to main workspace dashboard
      navigate('/');
    } catch (err) {
      alert(`Re-run failed: ${err.response?.data?.error || err.message}`);
      const rerunBtn = document.getElementById(`rerun-btn-${item._id}`);
      if (rerunBtn) rerunBtn.innerHTML = '<Play className="h-3 w-3 mr-1" /> Re-run';
    }
  };

  // Filter history
  const filteredHistory = history.filter(item => {
    const matchesSearch = 
      item.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.generatedSQL.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFavorite = !filterFavorite || item.isFavorite;
    return matchesSearch && matchesFavorite;
  });

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900 font-display">Query History</h1>
          <p className="text-xs text-zinc-500">View, favorite, or re-execute previously generated database queries.</p>
        </div>

        {/* Filter Toolbar */}
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              placeholder="Search history..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-48 sm:w-64 rounded-md border border-zinc-200 bg-white py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder-zinc-400 outline-none transition-all focus:border-zinc-400"
            />
          </div>

          <button
            onClick={() => setFilterFavorite(!filterFavorite)}
            className={`flex items-center gap-1.5 rounded-md border py-1.5 px-3 text-xs font-medium transition-all ${
              filterFavorite 
                ? 'border-amber-200 bg-amber-50 text-amber-700' 
                : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${filterFavorite ? 'fill-amber-500 text-amber-500' : ''}`} />
            Favorites
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-zinc-400 text-xs">
          Loading history...
        </div>
      ) : filteredHistory.length === 0 ? (
        <div className="flex flex-col items-center justify-center border border-dashed border-zinc-200 rounded-lg p-16 text-center bg-white shadow-xs">
          <History className="h-8 w-8 text-zinc-300 mb-3" />
          <h3 className="text-xs font-semibold text-zinc-700">No Query History</h3>
          <p className="mt-1 max-w-[280px] text-[11px] text-zinc-400">
            {searchQuery || filterFavorite 
              ? 'No historical logs match your filters.' 
              : 'Submit questions in the workspace, and they will populate here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredHistory.map((item) => (
            <div 
              key={item._id}
              className="group rounded-lg border border-zinc-200 bg-white p-4 transition-all hover:border-zinc-300 shadow-xs"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  {/* Meta tag details */}
                  <div className="flex flex-wrap items-center gap-2 text-[10px] text-zinc-400 font-medium">
                    <span className="flex items-center gap-1 bg-zinc-50 border border-zinc-200/50 px-1.5 py-0.5 rounded">
                      <Database className="h-2.5 w-2.5 text-zinc-400" />
                      {item.datasetId?.datasetName || 'Deleted Dataset'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="h-2.5 w-2.5" />
                      {new Date(item.timestamp).toLocaleString()}
                    </span>
                    <span className="flex items-center gap-1">
                      <Layers className="h-2.5 w-2.5" />
                      {item.resultCount} rows returned
                    </span>
                  </div>

                  {/* Question */}
                  <h3 className="text-xs font-semibold text-zinc-800 leading-tight">
                    {item.question}
                  </h3>

                  {/* Generated SQL snippet */}
                  <div className="flex items-center gap-2 rounded-md bg-zinc-50 border border-zinc-200/50 p-2 font-mono text-[10px] text-zinc-500 overflow-x-auto">
                    <Terminal className="h-3 w-3 text-zinc-400 shrink-0" />
                    <code className="whitespace-nowrap">{item.generatedSQL}</code>
                  </div>
                </div>

                {/* Actions Panel */}
                <div className="flex items-center gap-1.5">
                  {/* Favorite button */}
                  <button
                    onClick={(e) => handleToggleFavorite(item._id, e)}
                    className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-50 transition-colors"
                    title={item.isFavorite ? 'Unfavorite' : 'Favorite'}
                  >
                    <Star className={`h-4 w-4 ${item.isFavorite ? 'fill-amber-400 text-amber-400' : 'text-zinc-300 hover:text-zinc-400'}`} />
                  </button>

                  {/* Rerun button */}
                  <button
                    id={`rerun-btn-${item._id}`}
                    onClick={() => handleRerun(item)}
                    className="flex items-center gap-1 rounded-md border border-zinc-200 bg-white py-1 px-2.5 text-[10px] font-semibold text-zinc-700 hover:bg-zinc-50 transition-all shadow-xs shrink-0"
                  >
                    <Play className="h-3 w-3" />
                    Re-run
                  </button>

                  {/* Delete button */}
                  <button
                    onClick={(e) => handleDeleteHistory(item._id, e)}
                    className="rounded-md p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                    title="Delete entry"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
