import React from 'react';

function Dashboard({ systemInfo, connectionStatus, syncStatus }) {
  const formatUptime = (seconds) => {
    if (!seconds) return '0m';
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (days > 0) return `${days}d ${hours % 24}h`;
    if (hours > 0) return `${hours}h ${minutes % 60}m`;
    return `${minutes}m`;
  };

  const formatMemory = (bytes) => {
    if (!bytes) return '0 MB';
    return `${Math.round(bytes / 1024 / 1024)} MB`;
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-gray-900">
          System Dashboard
        </h2>
      </div>

      {/* System Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        <div className="p-4 bg-blue-50 rounded-lg">
          <div className="text-sm text-blue-600 font-medium">Environment</div>
          <div className="text-lg font-semibold text-blue-900">
            {systemInfo?.environment || 'Development'}
          </div>
        </div>

        <div className="p-4 bg-green-50 rounded-lg">
          <div className="text-sm text-green-600 font-medium">Uptime</div>
          <div className="text-lg font-semibold text-green-900">
            {formatUptime(systemInfo?.uptime)}
          </div>
        </div>

        <div className="p-4 bg-purple-50 rounded-lg">
          <div className="text-sm text-purple-600 font-medium">Memory Usage</div>
          <div className="text-lg font-semibold text-purple-900">
            {formatMemory(systemInfo?.memory?.used)}
          </div>
        </div>
      </div>

      {/* Square Configuration */}
      {systemInfo?.square && (
        <div className="mb-6">
          <h3 className="text-md font-medium text-gray-800 mb-3">Square Configuration</h3>
          <div className="bg-gray-50 p-4 rounded-lg space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Environment:</span>
              <span className="font-medium">{systemInfo.square.environment}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Location ID:</span>
              <span className="font-mono text-xs">{systemInfo.square.locationId || 'Auto-detected'}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Batch Size:</span>
              <span className="font-medium">{systemInfo.square.batchSize}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">API Delay:</span>
              <span className="font-medium">{systemInfo.square.delayMs}ms</span>
            </div>
          </div>
        </div>
      )}

      {/* Current Status Summary */}
      <div className="mb-6">
        <h3 className="text-md font-medium text-gray-800 mb-3">Status Summary</h3>
        <div className="space-y-2">
          <div className="flex items-center justify-between p-3 bg-gray-50 rounded">
            <span className="text-sm text-gray-600">Overall Health</span>
            <span className={`text-sm font-medium ${
              connectionStatus.overall === 'healthy' ? 'text-green-600' : 'text-red-600'
            }`}>
              {connectionStatus.overall === 'healthy' ? '✅ Healthy' : '❌ Issues Detected'}
            </span>
          </div>

          <div className="flex items-center justify-between p-3 bg-gray-50 rounded">
            <span className="text-sm text-gray-600">Sync Status</span>
            <span className={`text-sm font-medium ${
              syncStatus.isRunning ? 'text-blue-600' : 'text-gray-600'
            }`}>
              {syncStatus.isRunning ? '🔄 Running' : '⏸️ Idle'}
            </span>
          </div>

          {syncStatus.isRunning && syncStatus.currentPhase && (
            <div className="flex items-center justify-between p-3 bg-blue-50 rounded">
              <span className="text-sm text-blue-600">Current Phase</span>
              <span className="text-sm font-medium text-blue-900 capitalize">
                {syncStatus.currentPhase}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Footer Info */}
      <div className="mt-6 pt-4 border-t border-gray-200 text-xs text-gray-500 text-center">
        Square Data Sync Pro v{systemInfo?.version} • 
        Last updated: {new Date().toLocaleTimeString()}
      </div>
    </div>
  );
}

export default Dashboard;