import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

function DataStats() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        setLoading(true);
        const response = await api.get('/stats');
        setStats(response.data.stats);
      } catch (error) {
        console.error('Failed to fetch stats:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
    
    // Refresh stats every 30 seconds
    const interval = setInterval(fetchStats, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Database Statistics
        </h2>
        <div className="animate-pulse space-y-3">
          <div className="h-4 bg-gray-200 rounded"></div>
          <div className="h-4 bg-gray-200 rounded"></div>
          <div className="h-4 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  const statItems = stats ? [
    { label: 'Orders', value: stats.orders || 0, icon: '📋', color: 'blue' },
    { label: 'Line Items', value: stats.line_items || 0, icon: '📦', color: 'green' },
    { label: 'Tax Records', value: stats.order_taxes || 0, icon: '💰', color: 'yellow' },
    { label: 'Discounts', value: stats.order_discounts || 0, icon: '🎟️', color: 'purple' },
    { label: 'Fulfillments', value: stats.fulfillments || 0, icon: '🚚', color: 'orange' }
  ] : [];

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-900">
          Database Statistics
        </h2>
        <button
          onClick={() => window.location.reload()}
          className="text-xs text-gray-500 hover:text-gray-700"
        >
          🔄 Refresh
        </button>
      </div>

      {stats ? (
        <div className="space-y-3">
          {statItems.map((item) => (
            <div key={item.label} className="flex items-center justify-between p-2 bg-gray-50 rounded">
              <div className="flex items-center space-x-2">
                <span className="text-lg">{item.icon}</span>
                <span className="text-sm text-gray-700">{item.label}</span>
              </div>
              <span className={`text-sm font-semibold text-${item.color}-600`}>
                {item.value.toLocaleString()}
              </span>
            </div>
          ))}

          {/* Date Range Info */}
          {stats.dateRange && (
            <div className="mt-4 pt-4 border-t border-gray-200">
              <h3 className="text-sm font-medium text-gray-700 mb-2">Data Range</h3>
              <div className="text-xs text-gray-500 space-y-1">
                {stats.dateRange.earliest && (
                  <div>
                    Earliest: {new Date(stats.dateRange.earliest).toLocaleDateString()}
                  </div>
                )}
                {stats.dateRange.latest && (
                  <div>
                    Latest: {new Date(stats.dateRange.latest).toLocaleDateString()}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center py-4 text-gray-500">
          <div className="text-2xl mb-2">📊</div>
          <p className="text-sm">No data available</p>
        </div>
      )}
    </div>
  );
}

export default DataStats;