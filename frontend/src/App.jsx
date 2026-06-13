import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import UploadDataset from './pages/UploadDataset';
import QueryHistory from './pages/QueryHistory';
import SavedReports from './pages/SavedReports';
import Settings from './pages/Settings';

// Protected Route wrapper component
function ProtectedRoute({ children }) {
  const { token, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 text-xs text-zinc-400">
        Loading session...
      </div>
    );
  }
  
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  
  return children;
}

// Layout wrapper for authenticated routes
function AppLayout() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [activeDataset, setActiveDataset] = useState(null);
  
  // Shared state for re-running queries from History/Reports inside the Workspace Dashboard
  const [rerunResult, setRerunResult] = useState(null);

  const handleToggleSidebar = () => {
    setIsSidebarCollapsed(!isSidebarCollapsed);
  };

  return (
    <div className="min-h-screen bg-zinc-50 flex flex-col">
      {/* Top Navigation */}
      <Navbar 
        activeDatasetName={activeDataset?.datasetName} 
        onToggleSidebar={handleToggleSidebar}
        isSidebarCollapsed={isSidebarCollapsed}
      />

      <div className="flex flex-1 relative">
        {/* Left collapsible Sidebar */}
        <Sidebar 
          isCollapsed={isSidebarCollapsed} 
          onToggle={handleToggleSidebar} 
        />

        {/* Main Workspace content */}
        <main 
          className={`flex-1 p-6 transition-all duration-300 min-h-[calc(100vh-56px)] ${
            isSidebarCollapsed ? 'pl-20' : 'pl-62'
          }`}
        >
          <Routes>
            <Route 
              path="/" 
              element={
                <Dashboard 
                  activeDataset={activeDataset} 
                  rerunResult={rerunResult}
                  clearRerunResult={() => setRerunResult(null)}
                />
              } 
            />
            <Route 
              path="/upload" 
              element={
                <UploadDataset 
                  onDatasetChange={(dataset) => setActiveDataset(dataset)} 
                />
              } 
            />
            <Route 
              path="/history" 
              element={
                <QueryHistory 
                  onRerunResult={(result, dataset) => {
                    setRerunResult(result);
                    setActiveDataset(dataset);
                  }}
                />
              } 
            />
            <Route 
              path="/reports" 
              element={
                <SavedReports 
                  onRerunResult={(result, dataset) => {
                    setRerunResult(result);
                    setActiveDataset(dataset);
                  }}
                />
              } 
            />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Auth Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          
          {/* Protected Main Workspace Routes */}
          <Route 
            path="/*" 
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            } 
          />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}