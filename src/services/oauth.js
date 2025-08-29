const crypto = require('crypto');
const { SquareClient, SquareEnvironment } = require('square');
const logger = require('../utils/logger');

class SquareOAuthService {
  constructor() {
    this.client = new SquareClient({
      environment: process.env.SQUARE_ENVIRONMENT === 'production' 
        ? SquareEnvironment.Production 
        : SquareEnvironment.Sandbox
    });
    
    this.applicationId = process.env.SQUARE_APPLICATION_ID;
    this.redirectUrl = process.env.SQUARE_REDIRECT_URL;
    this.baseUrl = process.env.SQUARE_ENVIRONMENT === 'production'
      ? 'https://connect.squareup.com'
      : 'https://connect.squareupsandbox.com';
      
    // In-memory storage for PKCE verifiers (in production, use Redis or database)
    this.pkceStore = new Map();
  }

  /**
   * Generate PKCE code verifier (43-128 chars, A-Z a-z 0-9 -._~)
   */
  generateCodeVerifier() {
    const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
    const length = 64; // Good balance between security and URL length
    
    let result = '';
    const randomValues = crypto.randomBytes(length);
    
    for (let i = 0; i < length; i++) {
      result += charset[randomValues[i] % charset.length];
    }
    
    return result;
  }

  /**
   * Generate PKCE code challenge (base64url-encoded SHA256 hash)
   */
  generateCodeChallenge(verifier) {
    const hash = crypto.createHash('sha256').update(verifier).digest();
    return hash.toString('base64url');
  }

  /**
   * Generate OAuth authorization URL with PKCE
   */
  getAuthorizationUrl(state = null) {
    try {
      // Generate PKCE parameters
      const codeVerifier = this.generateCodeVerifier();
      const codeChallenge = this.generateCodeChallenge(codeVerifier);
      
      // Generate a random state for security
      const oauthState = state || crypto.randomBytes(16).toString('hex');
      
      // Store code verifier for this state
      this.pkceStore.set(oauthState, {
        codeVerifier,
        timestamp: Date.now(),
        expires: Date.now() + (10 * 60 * 1000) // 10 minutes
      });
      
      // Clean up expired verifiers
      this.cleanupExpiredVerifiers();
      
      const params = new URLSearchParams({
        'client_id': this.applicationId,
        'scope': 'ORDERS_READ MERCHANT_PROFILE_READ ITEMS_READ PAYMENTS_READ',
        'session': 'false',
        'state': oauthState,
        'code_challenge': codeChallenge,
        'code_challenge_method': 'S256'
      });

      const authUrl = `${this.baseUrl}/oauth2/authorize?${params.toString()}`;
      
      logger.info('Generated PKCE OAuth authorization URL', {
        state: oauthState,
        codeChallenge: codeChallenge.substring(0, 10) + '...',
        scopes: 'ORDERS_READ MERCHANT_PROFILE_READ ITEMS_READ PAYMENTS_READ'
      });

      return {
        authUrl,
        state: oauthState
      };
      
    } catch (error) {
      logger.error('Failed to generate OAuth URL', { error: error.message });
      throw new Error(`OAuth URL generation failed: ${error.message}`);
    }
  }

  /**
   * Exchange authorization code for access token using PKCE
   */
  async exchangeCodeForToken(authorizationCode, state) {
    try {
      logger.info('Exchanging authorization code for access token with PKCE', { state });

      // Retrieve code verifier for this state
      const pkceData = this.pkceStore.get(state);
      if (!pkceData) {
        throw new Error('Invalid or expired state parameter - PKCE verifier not found');
      }
      
      if (pkceData.expires < Date.now()) {
        this.pkceStore.delete(state);
        throw new Error('PKCE verifier expired');
      }
      
      // Use PKCE flow - no client secret needed
      const requestBody = {
        clientId: this.applicationId,
        code: authorizationCode,
        codeVerifier: pkceData.codeVerifier,
        grantType: 'authorization_code'
      };

      logger.info('Making token exchange request', {
        clientId: this.applicationId,
        codeVerifier: pkceData.codeVerifier.substring(0, 10) + '...',
        hasCode: !!authorizationCode
      });

      const response = await this.client.oAuth.obtainToken(requestBody);

      // Clean up used verifier
      this.pkceStore.delete(state);

      // Log the full response to debug
      logger.info('Token exchange response:', {
        hasResult: !!response.result,
        hasBody: !!response.body,
        responseKeys: Object.keys(response || {}),
        resultKeys: response.result ? Object.keys(response.result) : null
      });

      // Handle different response structures
      const tokenData = response.result || response.body || response;
      
      if (tokenData && (tokenData.access_token || tokenData.accessToken)) {
        // Handle both snake_case and camelCase
        const accessToken = tokenData.access_token || tokenData.accessToken;
        const refreshToken = tokenData.refresh_token || tokenData.refreshToken;
        const expiresAt = tokenData.expires_at || tokenData.expiresAt;
        const merchantId = tokenData.merchant_id || tokenData.merchantId;
        
        logger.info('Successfully obtained access token via PKCE', {
          merchantId,
          expiresAt,
          hasRefreshToken: !!refreshToken,
          tokenLength: accessToken?.length
        });

        return {
          success: true,
          accessToken,
          refreshToken,
          expiresAt,
          merchantId
        };
      } else {
        logger.error('Unexpected OAuth response structure:', { response });
        throw new Error('No access token in OAuth response');
      }

    } catch (error) {
      // Clean up verifier on error
      if (state) {
        this.pkceStore.delete(state);
      }
      
      logger.error('Failed to exchange authorization code for token', {
        error: error.message,
        errorDetails: error.errors || error.body || null,
        code: authorizationCode?.substring(0, 10) + '...'
      });
      
      throw new Error(`PKCE token exchange failed: ${error.message}`);
    }
  }

  /**
   * Refresh an expired access token
   */
  async refreshAccessToken(refreshToken, merchantId) {
    try {
      logger.info('Refreshing access token', { merchantId });

      const response = await this.client.oAuth.obtainToken({
        clientId: this.applicationId,
        refreshToken: refreshToken,
        grantType: 'refresh_token'
      });

      if (response.result) {
        const { accessToken, expiresAt } = response.result;
        
        logger.info('Successfully refreshed access token', {
          merchantId,
          expiresAt,
          tokenLength: accessToken?.length
        });

        return {
          success: true,
          accessToken,
          expiresAt
        };
      } else {
        throw new Error('No result in refresh response');
      }

    } catch (error) {
      logger.error('Failed to refresh access token', {
        error: error.message,
        errorDetails: error.errors || error.body || null,
        merchantId
      });
      
      throw new Error(`Token refresh failed: ${error.message}`);
    }
  }

  /**
   * Validate OAuth state parameter
   */
  validateState(receivedState, expectedState) {
    return receivedState === expectedState;
  }

  /**
   * Check if PKCE verifier exists for state
   */
  hasVerifierForState(state) {
    const pkceData = this.pkceStore.get(state);
    return pkceData && pkceData.expires > Date.now();
  }

  /**
   * Clean up expired PKCE verifiers
   */
  cleanupExpiredVerifiers() {
    const now = Date.now();
    for (const [state, data] of this.pkceStore.entries()) {
      if (data.expires < now) {
        this.pkceStore.delete(state);
      }
    }
  }

  /**
   * Get PKCE store status (for debugging)
   */
  getPKCEStatus() {
    this.cleanupExpiredVerifiers();
    return {
      activeVerifiers: this.pkceStore.size,
      states: Array.from(this.pkceStore.keys())
    };
  }
}

module.exports = new SquareOAuthService();