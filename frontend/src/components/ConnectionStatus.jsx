import React, { useState, useEffect } from 'react';
import axios from 'axios';

function ConnectionStatus({ status, wsConnected }) {
  const [authStatus, setAuthStatus] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  useEffect(() => {
    checkAuthStatus();
  }, []);

  const checkAuthStatus = async () => {
    try {
      const response = await axios.get('/auth/status');
      setAuthStatus(response.data);
    } catch (error) {
      console.error('Failed to check auth status:', error);
      setAuthStatus({ isAuthenticated: false });
    }
  };

  const isSquareConnected = authStatus?.isAuthenticated && 
    authStatus?.merchants?.length > 0 && 
    !authStatus?.merchants[0]?.isExpired;

  return (
    <>
      <div className="flex items-center space-x-4">
        {/* WebSocket Status */}
        <div className="flex items-center space-x-2">
          <div className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-green-500' : 'bg-red-500'}`} />
          <span className="text-sm text-gray-600">
            {wsConnected ? 'Connected' : 'Disconnected'}
          </span>
        </div>

        {/* Square Connection Status */}
        {isSquareConnected ? (
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 bg-green-500 rounded-full" />
            <span className="text-sm text-gray-600">Square Connected</span>
          </div>
        ) : (
          <button
            onClick={() => window.location.href = '/auth/square'}
            className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 flex items-center space-x-1"
          >
            <span>🔐</span>
            <span>Connect Square</span>
          </button>
        )}
      </div>

      {/* Auth Modal */}
      {showAuthModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <h3 className="text-lg font-semibold mb-4">Square Authentication</h3>
            
            {authStatus?.isAuthenticated ? (
              <div className="space-y-4">
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                  <span className="text-green-700 font-medium">Connected</span>
                </div>
                
                {authStatus.merchants?.map((merchant, index) => (
                  <div key={index} className="p-3 bg-gray-50 rounded text-sm">
                    <div>Merchant: {merchant.merchantId}</div>
                    <div>Expires: {new Date(merchant.expiresAt).toLocaleDateString()}</div>
                  </div>
                ))}
                
                <button
                  onClick={() => setShowAuthModal(false)}
                  className="w-full px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700"
                >
                  Close
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-gray-600">
                  Connect your Square account to start syncing data.
                </p>
                
                <div className="flex space-x-3">
                  <button
                    onClick={() => window.location.href = '/auth/square'}
                    className="flex-1 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                  >
                    Connect Square
                  </button>
                  <button
                    onClick={() => setShowAuthModal(false)}
                    className="px-4 py-2 bg-gray-300 text-gray-700 rounded hover:bg-gray-400"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default ConnectionStatus;