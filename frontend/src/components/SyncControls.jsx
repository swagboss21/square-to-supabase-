import React, { useState } from 'react';

function SyncControls({ connectionStatus, onSyncStart, onSyncStop, syncStatus }) {
  const [syncOptions, setSyncOptions] = useState({
    skipRecent: false,
    skipHistorical: false,
    recentDays: 30,
    historicalStartDate: '2022-01-01',
    chunkDays: 7
  });

  const isConnected = connectionStatus.square?.success && connectionStatus.database?.success;
  const isRunning = syncStatus.isRunning;

  const handleStartSync = () => {
    if (!isConnected || isRunning) return;
    onSyncStart(syncOptions);
  };

  const handleStopSync = () => {
    if (!isRunning) return;
    onSyncStop();
  };

  const handleQuickSync = (type) => {
    if (!isConnected || isRunning) return;
    
    let options;
    switch (type) {
      case 'test':
        options = { skipHistorical: true, recentDays: 1 };
        break;
      case 'recent':
        options = { skipHistorical: true, recentDays: 30 };
        break;
      case 'full':
        options = { skipRecent: false, skipHistorical: false };
        break;
      default:
        options = syncOptions;
    }
    
    onSyncStart(options);
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">
        Sync Controls
      </h2>

      {/* Quick Actions */}
      <div className="space-y-3 mb-6">
        <h3 className="text-sm font-medium text-gray-700">Quick Actions</h3>
        
        <div className="grid grid-cols-1 gap-2">
          <button
            onClick={() => handleQuickSync('test')}
            disabled={!isConnected || isRunning}
            className="w-full px-4 py-2 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            🧪 Test Sync (1 day)
          </button>
          
          <button
            onClick={() => handleQuickSync('recent')}
            disabled={!isConnected || isRunning}
            className="w-full px-4 py-2 text-sm font-medium text-green-700 bg-green-50 border border-green-200 rounded-md hover:bg-green-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            ⚡ Recent Sync (30 days)
          </button>
          
          <button
            onClick={() => handleQuickSync('full')}
            disabled={!isConnected || isRunning}
            className="w-full px-4 py-2 text-sm font-medium text-purple-700 bg-purple-50 border border-purple-200 rounded-md hover:bg-purple-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            🚀 Full Historical Sync
          </button>
        </div>
      </div>

      {/* Advanced Options */}
      <div className="space-y-4 mb-6">
        <h3 className="text-sm font-medium text-gray-700">Advanced Options</h3>
        
        <div className="space-y-3">
          <div>
            <label className="block text-sm text-gray-600 mb-1">
              Recent Days:
            </label>
            <input
              type="number"
              min="1"
              max="365"
              value={syncOptions.recentDays}
              onChange={(e) => setSyncOptions(prev => ({
                ...prev,
                recentDays: parseInt(e.target.value) || 30
              }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
              disabled={isRunning}
            />
          </div>
          
          <div>
            <label className="block text-sm text-gray-600 mb-1">
              Historical Start Date:
            </label>
            <input
              type="date"
              value={syncOptions.historicalStartDate}
              onChange={(e) => setSyncOptions(prev => ({
                ...prev,
                historicalStartDate: e.target.value
              }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
              disabled={isRunning}
            />
          </div>

          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="skipRecent"
              checked={syncOptions.skipRecent}
              onChange={(e) => setSyncOptions(prev => ({
                ...prev,
                skipRecent: e.target.checked
              }))}
              className="rounded border-gray-300"
              disabled={isRunning}
            />
            <label htmlFor="skipRecent" className="text-sm text-gray-600">
              Skip recent data
            </label>
          </div>

          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="skipHistorical"
              checked={syncOptions.skipHistorical}
              onChange={(e) => setSyncOptions(prev => ({
                ...prev,
                skipHistorical: e.target.checked
              }))}
              className="rounded border-gray-300"
              disabled={isRunning}
            />
            <label htmlFor="skipHistorical" className="text-sm text-gray-600">
              Skip historical data
            </label>
          </div>
        </div>
      </div>

      {/* Main Control Buttons */}
      <div className="flex space-x-3">
        {!isRunning ? (
          <button
            onClick={handleStartSync}
            disabled={!isConnected}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Start Sync
          </button>
        ) : (
          <button
            onClick={handleStopSync}
            className="flex-1 px-4 py-2 bg-red-600 text-white rounded-md font-medium hover:bg-red-700"
          >
            Stop Sync
          </button>
        )}
      </div>

      {/* Status Messages */}
      {!isConnected && (
        <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
          <p className="text-sm text-yellow-800">
            ⚠️ Please ensure all connections are healthy before starting sync
          </p>
        </div>
      )}

      {isRunning && (
        <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
          <p className="text-sm text-blue-800">
            🔄 Sync in progress... Check the progress panel for details
          </p>
        </div>
      )}
    </div>
  );
}

export default SyncControls;