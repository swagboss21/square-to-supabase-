const express = require('express');
const router = express.Router();
const oauthService = require('../services/oauth');
const tokenStorage = require('../services/token-storage');
const logger = require('../utils/logger');

/**
 * Initiate PKCE OAuth flow
 * GET /auth/square
 */
router.get('/square', (req, res) => {
  try {
    const { authUrl, state } = oauthService.getAuthorizationUrl();
    
    logger.info('Redirecting to Square PKCE OAuth', { 
      state,
      hasVerifier: oauthService.hasVerifierForState(state)
    });
    
    // Redirect to Square's OAuth page with PKCE parameters
    res.redirect(authUrl);
    
  } catch (error) {
    logger.error('PKCE OAuth initiation failed', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to initiate PKCE OAuth flow',
      details: error.message
    });
  }
});

/**
 * PKCE OAuth callback handler
 * GET /auth/square/callback
 */
router.get('/square/callback', async (req, res) => {
  try {
    const { code, state, error } = req.query;
    
    // Handle OAuth error from Square
    if (error) {
      logger.error('OAuth callback error from Square', { error });
      return res.redirect(`http://localhost:5173?error=${encodeURIComponent(error)}`);
    }
    
    // Validate required parameters
    if (!code || !state) {
      logger.error('Missing required OAuth parameters', { hasCode: !!code, hasState: !!state });
      return res.redirect('http://localhost:5173?error=missing_parameters');
    }
    
    // Validate PKCE state and verifier
    if (!oauthService.hasVerifierForState(state)) {
      logger.error('Invalid or expired PKCE state', { state });
      return res.redirect('http://localhost:5173?error=invalid_pkce_state');
    }
    
    // Exchange authorization code for token using PKCE
    const tokenData = await oauthService.exchangeCodeForToken(code, state);
    
    if (tokenData.success) {
      // Store token securely with encryption
      await tokenStorage.storeToken(
        tokenData.merchantId,
        tokenData.accessToken,
        tokenData.refreshToken,
        tokenData.expiresAt,
        'ORDERS_READ MERCHANT_PROFILE_READ ITEMS_READ PAYMENTS_READ'
      );
      
      logger.info('PKCE OAuth flow completed successfully', {
        merchantId: tokenData.merchantId,
        hasRefreshToken: !!tokenData.refreshToken,
        expiresAt: tokenData.expiresAt
      });
      
      // Redirect back to frontend with success
      res.redirect(`http://localhost:5173?success=true&merchant_id=${tokenData.merchantId}`);
      
    } else {
      logger.error('PKCE token exchange failed');
      res.redirect('http://localhost:5173?error=pkce_token_exchange_failed');
    }
    
  } catch (error) {
    logger.error('PKCE OAuth callback processing failed', { 
      error: error.message,
      stack: error.stack
    });
    res.redirect(`http://localhost:5173?error=${encodeURIComponent('pkce_callback_failed')}`);
  }
});

/**
 * Get OAuth status and stored tokens
 * GET /auth/status
 */
router.get('/status', async (req, res) => {
  try {
    const tokens = await tokenStorage.getAllTokens();
    
    const merchants = tokens.map(token => ({
      merchantId: token.merchant_id,
      hasToken: true,
      expiresAt: token.expires_at,
      scopes: token.scopes,
      source: token.source,
      isExpired: token.expires_at ? new Date(token.expires_at) < new Date() : false,
      updatedAt: token.updated_at
    }));
    
    const pkceStatus = oauthService.getPKCEStatus();
    const storageStatus = tokenStorage.getStorageStatus();
    
    res.json({
      success: true,
      isAuthenticated: merchants.length > 0 && merchants.some(m => !m.isExpired),
      merchants,
      pkce: pkceStatus,
      storage: storageStatus,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('Failed to get auth status', { error: error.message });
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * Get access token for a specific merchant
 * GET /auth/token/:merchantId
 */
router.get('/token/:merchantId', async (req, res) => {
  try {
    const { merchantId } = req.params;
    const tokenData = await tokenStorage.getToken(merchantId);
    
    if (!tokenData) {
      return res.status(404).json({
        success: false,
        error: 'No token found for merchant',
        merchantId
      });
    }
    
    // Check if token is expired
    const isExpired = tokenData.expiresAt ? new Date(tokenData.expiresAt) < new Date() : false;
    
    res.json({
      success: true,
      hasToken: true,
      isExpired,
      expiresAt: tokenData.expiresAt,
      scopes: tokenData.scopes,
      source: tokenData.source,
      // Don't return the actual token for security
      tokenLength: tokenData.accessToken?.length
    });
    
  } catch (error) {
    logger.error('Failed to get merchant token info', { 
      error: error.message,
      merchantId: req.params.merchantId 
    });
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Refresh token for a merchant
 * POST /auth/refresh/:merchantId
 */
router.post('/refresh/:merchantId', async (req, res) => {
  try {
    const { merchantId } = req.params;
    const tokenData = await tokenStorage.getToken(merchantId);
    
    if (!tokenData || !tokenData.refreshToken) {
      return res.status(400).json({
        success: false,
        error: 'No refresh token available for merchant',
        merchantId
      });
    }
    
    // Attempt to refresh the token
    const refreshResult = await oauthService.refreshAccessToken(
      tokenData.refreshToken,
      merchantId
    );
    
    if (refreshResult.success) {
      // Store the new token
      await tokenStorage.storeToken(
        merchantId,
        refreshResult.accessToken,
        tokenData.refreshToken, // Keep existing refresh token
        refreshResult.expiresAt,
        tokenData.scopes
      );
      
      logger.info('Token refreshed successfully', { merchantId });
      
      res.json({
        success: true,
        merchantId,
        expiresAt: refreshResult.expiresAt,
        message: 'Token refreshed successfully'
      });
      
    } else {
      res.status(400).json({
        success: false,
        error: 'Token refresh failed',
        merchantId
      });
    }
    
  } catch (error) {
    logger.error('Token refresh failed', { 
      error: error.message,
      merchantId: req.params.merchantId 
    });
    res.status(500).json({
      success: false,
      error: error.message,
      merchantId: req.params.merchantId
    });
  }
});

/**
 * Delete token for a merchant
 * DELETE /auth/token/:merchantId
 */
router.delete('/token/:merchantId', async (req, res) => {
  try {
    const { merchantId } = req.params;
    const success = await tokenStorage.deleteToken(merchantId);
    
    if (success) {
      logger.info('Token deleted successfully', { merchantId });
      res.json({
        success: true,
        message: 'Token deleted successfully',
        merchantId
      });
    } else {
      res.status(500).json({
        success: false,
        error: 'Failed to delete token',
        merchantId
      });
    }
    
  } catch (error) {
    logger.error('Token deletion failed', { 
      error: error.message,
      merchantId: req.params.merchantId 
    });
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Clear all stored tokens (for testing/reset)
 * POST /auth/clear
 */
router.post('/clear', async (req, res) => {
  try {
    const success = await tokenStorage.clearAllTokens();
    
    if (success) {
      logger.info('All OAuth tokens cleared');
      res.json({
        success: true,
        message: 'All tokens cleared successfully'
      });
    } else {
      res.status(500).json({
        success: false,
        error: 'Failed to clear all tokens'
      });
    }
    
  } catch (error) {
    logger.error('Clear all tokens failed', { error: error.message });
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get the best available token for API calls
 * This is used internally by the Square API service
 */
router.getTokenForMerchant = async (merchantId) => {
  try {
    const tokenData = await tokenStorage.getToken(merchantId);
    if (!tokenData) {
      return null;
    }
    
    // Check if token is expired
    if (tokenData.expiresAt && new Date(tokenData.expiresAt) < new Date()) {
      logger.info('Token expired, attempting refresh', { merchantId });
      
      if (tokenData.refreshToken) {
        try {
          const refreshResult = await oauthService.refreshAccessToken(
            tokenData.refreshToken,
            merchantId
          );
          
          if (refreshResult.success) {
            // Store the new token
            await tokenStorage.storeToken(
              merchantId,
              refreshResult.accessToken,
              tokenData.refreshToken,
              refreshResult.expiresAt,
              tokenData.scopes
            );
            
            return refreshResult.accessToken;
          }
        } catch (refreshError) {
          logger.error('Auto-refresh failed', { error: refreshError.message, merchantId });
        }
      }
      
      logger.warn('Token expired and cannot be refreshed', { merchantId });
      return null;
    }
    
    return tokenData.accessToken;
    
  } catch (error) {
    logger.error('Failed to get token for merchant', { error: error.message, merchantId });
    return null;
  }
};

/**
 * Get the first available valid token
 * Useful when you only have one merchant
 */
router.getDefaultToken = async () => {
  try {
    const tokens = await tokenStorage.getAllTokens();
    if (tokens.length === 0) {
      return null;
    }
    
    // Find the first non-expired token
    for (const token of tokens) {
      const isExpired = token.expires_at ? new Date(token.expires_at) < new Date() : false;
      if (!isExpired) {
        return await router.getTokenForMerchant(token.merchant_id);
      }
    }
    
    // If all tokens are expired, try to refresh the first one
    return await router.getTokenForMerchant(tokens[0].merchant_id);
    
  } catch (error) {
    logger.error('Failed to get default token', { error: error.message });
    return null;
  }
};

/**
 * Debug endpoint for PKCE status
 * GET /auth/debug
 */
router.get('/debug', (req, res) => {
  try {
    const pkceStatus = oauthService.getPKCEStatus();
    const storageStatus = tokenStorage.getStorageStatus();
    
    res.json({
      success: true,
      pkce: pkceStatus,
      storage: storageStatus,
      environment: {
        hasAppId: !!process.env.SQUARE_APPLICATION_ID,
        hasRedirectUrl: !!process.env.SQUARE_REDIRECT_URL,
        environment: process.env.SQUARE_ENVIRONMENT,
        hasEncryptionKey: !!process.env.TOKEN_ENCRYPTION_KEY
      },
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Export the token getter functions for use by other services
module.exports = router;
module.exports.getTokenForMerchant = router.getTokenForMerchant;
module.exports.getDefaultToken = router.getDefaultToken;