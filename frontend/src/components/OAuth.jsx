import React, { useState, useEffect } from 'react';
import axios from 'axios';

const OAuth = () => {
  const [authStatus, setAuthStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [debugInfo, setDebugInfo] = useState(null);

  useEffect(() => {
    checkAuthStatus();
    
    // Check URL parameters for OAuth callback
    const urlParams = new URLSearchParams(window.location.search);
    const success = urlParams.get('success');
    const error = urlParams.get('error');
    const merchantId = urlParams.get('merchant_id');
    
    if (success) {
      alert(`✅ PKCE OAuth successful! Merchant ID: ${merchantId}`);
      checkAuthStatus(); // Refresh status
      // Clean URL
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (error) {
      let errorMessage = error;
      switch(error) {
        case 'invalid_pkce_state':
          errorMessage = 'PKCE state validation failed. Please try again.';
          break;
        case 'pkce_token_exchange_failed':
          errorMessage = 'Token exchange failed. Check your Square app configuration.';
          break;
        case 'pkce_callback_failed':
          errorMessage = 'OAuth callback processing failed.';
          break;
        default:
          errorMessage = `OAuth failed: ${error}`;
      }
      alert(`❌ ${errorMessage}`);
      // Clean URL
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const checkAuthStatus = async () => {
    try {
      const response = await axios.get('/auth/status');
      setAuthStatus(response.data);
    } catch (error) {
      console.error('Failed to check auth status:', error);
      setAuthStatus({ success: false, error: error.message });
    } finally {
      setLoading(false);
    }
  };

  const getDebugInfo = async () => {
    try {
      const response = await axios.get('/auth/debug');
      setDebugInfo(response.data);
    } catch (error) {
      console.error('Failed to get debug info:', error);
      setDebugInfo({ success: false, error: error.message });
    }
  };

  const initiateOAuth = () => {
    // Redirect to PKCE OAuth endpoint
    window.location.href = '/auth/square';
  };

  const refreshToken = async (merchantId) => {
    try {
      const response = await axios.post(`/auth/refresh/${merchantId}`);
      if (response.data.success) {
        alert('Token refreshed successfully!');
        checkAuthStatus();
      } else {
        alert('Token refresh failed: ' + response.data.error);
      }
    } catch (error) {
      alert('Token refresh failed: ' + error.response?.data?.error || error.message);
    }
  };

  const deleteToken = async (merchantId) => {
    if (confirm(`Delete token for merchant ${merchantId}?`)) {
      try {
        const response = await axios.delete(`/auth/token/${merchantId}`);
        if (response.data.success) {
          alert('Token deleted successfully!');
          checkAuthStatus();
        } else {
          alert('Token deletion failed: ' + response.data.error);
        }
      } catch (error) {
        alert('Token deletion failed: ' + error.response?.data?.error || error.message);
      }
    }
  };

  const clearAllTokens = async () => {
    if (confirm('Clear ALL tokens? This cannot be undone.')) {
      try {
        await axios.post('/auth/clear');
        alert('All tokens cleared successfully');
        checkAuthStatus();
      } catch (error) {
        alert('Failed to clear tokens: ' + error.message);
      }
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">Square PKCE OAuth Status</h2>
        <div className="flex items-center space-x-2">
          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
          <span>Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">Square PKCE OAuth Authentication</h2>
        <div className="flex space-x-2">
          <button
            onClick={getDebugInfo}
            className="px-3 py-1 bg-gray-100 text-gray-600 rounded text-sm hover:bg-gray-200"
          >
            Debug
          </button>
          <button
            onClick={checkAuthStatus}
            className="px-3 py-1 bg-blue-100 text-blue-600 rounded text-sm hover:bg-blue-200"
          >
            Refresh
          </button>
        </div>
      </div>
      
      {authStatus?.success ? (
        <div>
          {authStatus.isAuthenticated ? (
            <div className="space-y-4">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                <span className="text-green-700 font-medium">✅ Authenticated (PKCE)</span>
              </div>
              
              <div className="bg-green-50 p-4 rounded-md">
                <h3 className="font-medium text-green-800 mb-2">Connected Merchants:</h3>
                {authStatus.merchants.map((merchant, index) => (
                  <div key={index} className="border-b border-green-200 pb-2 mb-2 last:border-b-0">
                    <div className="flex items-center justify-between">
                      <div className="text-sm text-green-700">
                        <div className="font-medium">Merchant ID: {merchant.merchantId}</div>
                        <div>Scopes: {merchant.scopes}</div>
                        <div>Source: {merchant.source}</div>
                        {merchant.expiresAt && (
                          <div className={merchant.isExpired ? 'text-red-600' : ''}>
                            Expires: {new Date(merchant.expiresAt).toLocaleString()}
                            {merchant.isExpired && ' (EXPIRED)'}
                          </div>
                        )}
                        <div>Updated: {new Date(merchant.updatedAt).toLocaleString()}</div>
                      </div>
                      <div className="flex space-x-1">
                        {merchant.isExpired && (
                          <button
                            onClick={() => refreshToken(merchant.merchantId)}
                            className="px-2 py-1 bg-yellow-500 text-white rounded text-xs hover:bg-yellow-600"
                          >
                            Refresh
                          </button>
                        )}
                        <button
                          onClick={() => deleteToken(merchant.merchantId)}
                          className="px-2 py-1 bg-red-500 text-white rounded text-xs hover:bg-red-600"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              
              {/* PKCE Status */}
              {authStatus.pkce && (
                <div className="bg-blue-50 p-3 rounded-md">
                  <h4 className="font-medium text-blue-800 mb-1">PKCE Status:</h4>
                  <div className="text-sm text-blue-700">
                    Active verifiers: {authStatus.pkce.activeVerifiers}
                  </div>
                </div>
              )}

              {/* Storage Status */}
              {authStatus.storage && (
                <div className="bg-purple-50 p-3 rounded-md">
                  <h4 className="font-medium text-purple-800 mb-1">Storage Status:</h4>
                  <div className="text-sm text-purple-700">
                    <div>Cache size: {authStatus.storage.cacheSize}</div>
                    <div>Encryption: {authStatus.storage.encryptionKeySource}</div>
                  </div>
                </div>
              )}
              
              <div className="space-x-2">
                <button
                  onClick={initiateOAuth}
                  className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                >
                  Add Another Merchant
                </button>
                <button
                  onClick={clearAllTokens}
                  className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
                >
                  Clear All Tokens
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                <span className="text-red-700 font-medium">❌ Not Authenticated</span>
              </div>
              
              <div className="bg-yellow-50 p-4 rounded-md">
                <p className="text-yellow-800 text-sm mb-2">
                  <strong>PKCE OAuth 2.1 Authentication Required</strong>
                </p>
                <p className="text-yellow-800 text-sm mb-2">
                  This will redirect you to Square's secure authorization page using PKCE (Proof Key for Code Exchange) for enhanced security.
                </p>
                <p className="text-yellow-700 text-sm">
                  Required permissions: ORDERS_READ, MERCHANT_PROFILE_READ, ITEMS_READ, PAYMENTS_READ
                </p>
              </div>
              
              <div className="flex flex-col space-y-3">
                <button
                  onClick={initiateOAuth}
                  className="w-full px-6 py-4 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium flex items-center justify-center space-x-2 text-lg"
                >
                  <span>🔐</span>
                  <span>Connect to Square (PKCE)</span>
                </button>
                <p className="text-center text-gray-600 text-sm">
                  Click above to sign in with your Square account
                </p>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 bg-red-500 rounded-full"></div>
            <span className="text-red-700 font-medium">❌ Error</span>
          </div>
          
          <div className="bg-red-50 p-4 rounded-md">
            <p className="text-red-800 text-sm mb-2">
              Failed to check authentication status: {authStatus?.error}
            </p>
            <p className="text-red-700 text-sm">
              You can try connecting to Square to resolve authentication issues.
            </p>
          </div>
          
          <div className="flex space-x-3">
            <button
              onClick={initiateOAuth}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium flex items-center space-x-2"
            >
              <span>🔐</span>
              <span>Connect to Square</span>
            </button>
            <button
              onClick={checkAuthStatus}
              className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
            >
              Retry Status Check
            </button>
          </div>
        </div>
      )}

      {/* Debug Information */}
      {debugInfo && (
        <div className="mt-4 p-3 bg-gray-50 rounded-md">
          <h4 className="font-medium text-gray-800 mb-2">Debug Information:</h4>
          <pre className="text-xs text-gray-600 overflow-x-auto">
            {JSON.stringify(debugInfo, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};

export default OAuth;