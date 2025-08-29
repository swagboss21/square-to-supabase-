import React from 'react';

function SyncProgress({ syncStatus }) {
  const { 
    isRunning, 
    currentPhase, 
    progress = 0, 
    stats = {}, 
    error,
    currentChunk,
    totalChunks,
    currentChunkLabel,
    phaseDescription
  } = syncStatus;

  const getPhaseDisplay = (phase) => {
    switch (phase) {
      case 'starting':
        return { icon: '🚀', label: 'Starting Sync', color: 'blue' };
      case 'connections':
        return { icon: '🔍', label: 'Testing Connections', color: 'blue' };
      case 'recent':
        return { icon: '⚡', label: 'Syncing Recent Data', color: 'green' };
      case 'historical':
        return { icon: '📚', label: 'Syncing Historical Data', color: 'purple' };
      case 'completed':
        return { icon: '✅', label: 'Sync Completed', color: 'green' };
      case 'error':
        return { icon: '❌', label: 'Sync Error', color: 'red' };
      default:
        return { icon: '⏸️', label: 'Ready', color: 'gray' };
    }
  };

  const phaseInfo = getPhaseDisplay(currentPhase);
  
  // Calculate actual progress
  const displayProgress = isRunning ? Math.min(Math.max(progress, 0), 100) : (currentPhase === 'completed' ? 100 : 0);

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">
        Sync Progress
      </h2>

      {/* Current Status */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-2">
            <span className="text-lg">{phaseInfo.icon}</span>
            <span className={`text-sm font-medium text-${phaseInfo.color}-600`}>
              {phaseInfo.label}
            </span>
            {phaseDescription && (
              <span className="text-xs text-gray-500">
                - {phaseDescription}
              </span>
            )}
          </div>
          <span className="text-sm text-gray-500">
            {Math.round(displayProgress)}%
          </span>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div
            className={`bg-${phaseInfo.color}-600 h-2 rounded-full transition-all duration-300`}
            style={{ width: `${displayProgress}%` }}
          />
        </div>

        {/* Chunk Progress for Historical Sync */}
        {currentPhase === 'historical' && totalChunks > 0 && (
          <div className="mt-2 text-xs text-gray-600">
            Processing chunk {currentChunk} of {totalChunks}
            {currentChunkLabel && ` (${currentChunkLabel})`}
          </div>
        )}
      </div>

      {/* Statistics Grid */}
      {(isRunning || stats.totalOrders > 0) && (
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div className="text-center p-3 bg-gray-50 rounded-lg">
            <div className="text-2xl font-bold text-blue-600">
              {(stats.totalOrders || 0).toLocaleString()}
            </div>
            <div className="text-xs text-gray-500">Orders</div>
          </div>

          <div className="text-center p-3 bg-gray-50 rounded-lg">
            <div className="text-2xl font-bold text-green-600">
              {(stats.totalLineItems || 0).toLocaleString()}
            </div>
            <div className="text-xs text-gray-500">Line Items</div>
          </div>

          <div className="text-center p-3 bg-gray-50 rounded-lg">
            <div className="text-2xl font-bold text-purple-600">
              {(stats.totalTaxes || 0).toLocaleString()}
            </div>
            <div className="text-xs text-gray-500">Taxes</div>
          </div>

          <div className="text-center p-3 bg-gray-50 rounded-lg">
            <div className="text-2xl font-bold text-orange-600">
              {(stats.totalDiscounts || 0).toLocaleString()}
            </div>
            <div className="text-xs text-gray-500">Discounts</div>
          </div>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md">
          <p className="text-sm text-red-800">
            <strong>Error:</strong> {error}
          </p>
        </div>
      )}

      {/* Duration */}
      {isRunning && stats.startTime && (
        <div className="text-xs text-gray-500 text-center">
          Started: {new Date(stats.startTime).toLocaleTimeString()}
          {stats.duration && (
            <span> • Duration: {Math.round(stats.duration / 1000)}s</span>
          )}
        </div>
      )}

      {/* Completion Summary */}
      {!isRunning && currentPhase === 'completed' && stats.duration && (
        <div className="text-center py-4 text-gray-600">
          <div className="text-2xl mb-2">🎉</div>
          <p className="text-sm font-medium">Sync completed successfully!</p>
          <p className="text-xs mt-1">
            Duration: {Math.round(stats.duration / 1000 / 60)} minutes
          </p>
        </div>
      )}

      {/* No Activity State */}
      {!isRunning && !stats.totalOrders && !error && currentPhase !== 'completed' && (
        <div className="text-center py-8 text-gray-500">
          <div className="text-4xl mb-2">📊</div>
          <p className="text-sm">No sync activity yet</p>
          <p className="text-xs">Start a sync to see progress here</p>
        </div>
      )}
    </div>
  );
}

export default SyncProgress;