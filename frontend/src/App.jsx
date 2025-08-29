import React, { useState, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from 'react-query';
import toast, { Toaster } from 'react-hot-toast';
import Dashboard from './components/Dashboard';
import ConnectionStatus from './components/ConnectionStatus';
import SyncControls from './components/SyncControls';
import SyncProgress from './components/SyncProgress';
import DataStats from './components/DataStats';
import { useWebSocket } from './hooks/useSync';
import { api } from './services/api';
import './styles/index.css';

// Create a client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 30000, // 30 seconds
    },
  },
});

function App() {
  const [systemInfo, setSystemInfo] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState({
    square: null,
    database: null,
    overall: 'unknown'
  });
  
  // WebSocket connection for real-time updates
  const { 
    syncStatus, 
    isConnected: wsConnected, 
    emit 
  } = useWebSocket('http://localhost:3001');

  // Load system info on startup
  useEffect(() => {
    const loadSystemInfo = async () => {
      try {
        const response = await api.get('/info');
        setSystemInfo(response.data);
      } catch (error) {
        console.error('Failed to load system info:', error);
        toast.error('Failed to load system info');
      }
    };

    loadSystemInfo();
  }, []);

  // Test connections on startup
  useEffect(() => {
    const testConnections = async () => {
      const results = { square: null, database: null };

      try {
        const squareTest = await api.post('/test/square');
        results.square = { success: true, data: squareTest.data };
        toast.success('Square API connected');
      } catch (error) {
        results.square = { success: false, error: error.response?.data?.error || error.message };
        toast.error('Square API connection failed');
      }

      try {
        const dbTest = await api.post('/test/database');
        results.database = { success: true, data: dbTest.data };
        toast.success('Database connected');
      } catch (error) {
        results.database = { success: false, error: error.response?.data?.error || error.message };
        toast.error('Database connection failed');
      }

      const overall = results.square?.success && results.database?.success 
        ? 'healthy' 
        : 'error';

      setConnectionStatus({
        square: results.square,
        database: results.database,
        overall
      });
    };

    testConnections();
  }, []);

  // Listen for sync events and show toasts
  useEffect(() => {
    if (syncStatus.isRunning && syncStatus.currentPhase === 'starting') {
      toast.success('Data sync started!');
    }
    if (!syncStatus.isRunning && syncStatus.currentPhase === 'completed') {
      toast.success('Data sync completed successfully!');
    }
    if (syncStatus.currentPhase === 'error') {
      toast.error(`Sync error: ${syncStatus.error}`);
    }
  }, [syncStatus]);

  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen bg-gray-50">
        {/* Header */}
        <header className="bg-white shadow-sm border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center py-4">
              <div className="flex items-center space-x-4">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                    <span className="text-white font-bold text-sm">SQ</span>
                  </div>
                  <div>
                    <h1 className="text-xl font-bold text-gray-900">
                      Square Data Sync Pro
                    </h1>
                    <p className="text-xs text-gray-500">
                      v{systemInfo?.version} • {systemInfo?.environment}
                    </p>
                  </div>
                </div>
              </div>
              
              <div className="flex items-center space-x-4">
                <ConnectionStatus 
                  status={connectionStatus} 
                  wsConnected={wsConnected}
                />
                
                {/* System Status Indicator */}
                <div className="flex items-center space-x-2">
                  <div className={`w-2 h-2 rounded-full ${
                    connectionStatus.overall === 'healthy' 
                      ? 'bg-green-500' 
                      : connectionStatus.overall === 'error'
                      ? 'bg-red-500'
                      : 'bg-yellow-500'
                  }`} />
                  <span className="text-sm text-gray-600 capitalize">
                    {connectionStatus.overall}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Connection Status Alert */}
          {connectionStatus.overall === 'error' && (
            <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="ml-3">
                  <h3 className="text-sm font-medium text-red-800">
                    Connection Issues Detected
                  </h3>
                  <div className="mt-2 text-sm text-red-700">
                    <ul className="list-disc list-inside space-y-1">
                      {!connectionStatus.square?.success && (
                        <li>Square API: {connectionStatus.square?.error}</li>
                      )}
                      {!connectionStatus.database?.success && (
                        <li>Database: {connectionStatus.database?.error}</li>
                      )}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Dashboard Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column - Controls */}
            <div className="lg:col-span-1 space-y-6">
              <SyncControls 
                connectionStatus={connectionStatus}
                onSyncStart={(options) => emit('start-sync', options)}
                onSyncStop={() => emit('stop-sync')}
                syncStatus={syncStatus}
              />
              
              <DataStats />
            </div>

            {/* Right Column - Progress & Dashboard */}
            <div className="lg:col-span-2 space-y-6">
              <SyncProgress syncStatus={syncStatus} />
              
              <Dashboard 
                systemInfo={systemInfo}
                connectionStatus={connectionStatus}
                syncStatus={syncStatus}
              />
            </div>
          </div>
        </main>

        {/* Footer */}
        <footer className="bg-white border-t border-gray-200 mt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <div className="flex justify-between items-center text-sm text-gray-500">
              <div>
                <p>Square Data Sync Pro - Professional business intelligence platform</p>
              </div>
              <div className="flex items-center space-x-4">
                <span>Uptime: {systemInfo?.uptime ? Math.floor(systemInfo.uptime / 60) : 0}m</span>
                <span>•</span>
                <span>Memory: {systemInfo?.memory ? Math.round(systemInfo.memory.used / 1024 / 1024) : 0}MB</span>
              </div>
            </div>
          </div>
        </footer>

        {/* Toast Notifications */}
        <Toaster 
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#363636',
              color: '#fff',
            },
            success: {
              iconTheme: {
                primary: '#22C55E',
                secondary: '#fff',
              },
            },
            error: {
              iconTheme: {
                primary: '#EF4444',
                secondary: '#fff',
              },
            },
          }}
        />
      </div>
    </QueryClientProvider>
  );
}

export default App;