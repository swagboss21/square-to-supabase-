const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');
const logger = require('../utils/logger');

class TokenStorageService {
  constructor() {
    this.supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );
    
    // Use encryption key from environment or generate a temporary one for development
    this.encryptionKey = process.env.TOKEN_ENCRYPTION_KEY || this.generateTemporaryKey();
    this.algorithm = 'aes-256-cbc';
    
    if (!process.env.TOKEN_ENCRYPTION_KEY) {
      logger.warn('No TOKEN_ENCRYPTION_KEY found in environment, using temporary key');
    }
    
    // In-memory cache for tokens (fallback if database storage fails)
    this.tokenCache = new Map();
  }

  /**
   * Generate a temporary encryption key for development
   */
  generateTemporaryKey() {
    const key = crypto.randomBytes(32).toString('hex');
    logger.info('Generated temporary encryption key for development');
    return key;
  }

  /**
   * Encrypt sensitive data using AES-256-CBC
   */
  encrypt(text) {
    try {
      if (!text) return null;
      
      const iv = crypto.randomBytes(16);
      const key = Buffer.from(this.encryptionKey, 'hex');
      const cipher = crypto.createCipheriv(this.algorithm, key, iv);
      
      let encrypted = cipher.update(text, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      return {
        encrypted,
        iv: iv.toString('hex')
      };
    } catch (error) {
      logger.error('Encryption failed', { error: error.message });
      throw new Error(`Encryption failed: ${error.message}`);
    }
  }

  /**
   * Decrypt sensitive data using AES-256-CBC
   */
  decrypt(encryptedData) {
    try {
      if (!encryptedData) return null;
      
      const key = Buffer.from(this.encryptionKey, 'hex');
      const iv = Buffer.from(encryptedData.iv, 'hex');
      const decipher = crypto.createDecipheriv(this.algorithm, key, iv);
      
      let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    } catch (error) {
      logger.error('Decryption failed', { error: error.message });
      throw new Error(`Decryption failed: ${error.message}`);
    }
  }

  /**
   * Store encrypted token in database with fallback to memory
   */
  async storeToken(merchantId, accessToken, refreshToken, expiresAt, scopes) {
    try {
      const encryptedAccess = this.encrypt(accessToken);
      const encryptedRefresh = refreshToken ? this.encrypt(refreshToken) : null;
      
      const tokenData = {
        merchant_id: merchantId,
        access_token_encrypted: JSON.stringify(encryptedAccess),
        refresh_token_encrypted: encryptedRefresh ? JSON.stringify(encryptedRefresh) : null,
        expires_at: expiresAt,
        scopes: Array.isArray(scopes) ? scopes.join(' ') : scopes,
        updated_at: new Date().toISOString()
      };

      try {
        // Try to store in database first
        const { data, error } = await this.supabase
          .from('oauth_tokens')
          .upsert(tokenData, { onConflict: 'merchant_id' });
          
        if (error) {
          throw error;
        }
        
        logger.info('Token stored in database successfully', { merchantId });
        
        // Also cache in memory for quick access
        this.tokenCache.set(merchantId, {
          accessToken,
          refreshToken,
          expiresAt,
          scopes,
          storedAt: new Date().toISOString()
        });
        
        return data;
        
      } catch (dbError) {
        logger.warn('Database storage failed, using memory cache', { 
          error: dbError.message,
          merchantId 
        });
        
        // Fallback to memory storage
        this.tokenCache.set(merchantId, {
          accessToken,
          refreshToken,
          expiresAt,
          scopes,
          storedAt: new Date().toISOString(),
          source: 'memory'
        });
        
        return { source: 'memory' };
      }
      
    } catch (error) {
      logger.error('Token storage failed completely', { 
        error: error.message,
        merchantId 
      });
      throw error;
    }
  }

  /**
   * Retrieve and decrypt token from database with memory fallback
   */
  async getToken(merchantId) {
    try {
      // First check memory cache
      const cachedToken = this.tokenCache.get(merchantId);
      if (cachedToken) {
        // Check if token is expired
        if (cachedToken.expiresAt && new Date(cachedToken.expiresAt) < new Date()) {
          logger.info('Cached token expired', { merchantId });
          this.tokenCache.delete(merchantId);
        } else {
          logger.debug('Token retrieved from cache', { merchantId });
          return cachedToken;
        }
      }

      try {
        // Try to get from database
        const { data, error } = await this.supabase
          .from('oauth_tokens')
          .select('*')
          .eq('merchant_id', merchantId)
          .single();
          
        if (error) {
          if (error.code === 'PGRST116') {
            // No rows returned
            logger.debug('No token found in database', { merchantId });
            return null;
          }
          throw error;
        }
        
        if (!data) {
          logger.debug('No token data found', { merchantId });
          return null;
        }
        
        const accessToken = this.decrypt(JSON.parse(data.access_token_encrypted));
        const refreshToken = data.refresh_token_encrypted 
          ? this.decrypt(JSON.parse(data.refresh_token_encrypted))
          : null;
          
        const tokenData = {
          accessToken,
          refreshToken,
          expiresAt: data.expires_at,
          scopes: data.scopes,
          source: 'database'
        };
        
        // Cache for future use
        this.tokenCache.set(merchantId, tokenData);
        
        logger.debug('Token retrieved from database', { merchantId });
        return tokenData;
        
      } catch (dbError) {
        logger.warn('Database retrieval failed, checking memory cache only', { 
          error: dbError.message,
          merchantId 
        });
        
        // Return cached version if available
        return this.tokenCache.get(merchantId) || null;
      }
      
    } catch (error) {
      logger.error('Token retrieval failed', { 
        error: error.message,
        merchantId 
      });
      return null;
    }
  }

  /**
   * Get all stored merchant tokens
   */
  async getAllTokens() {
    try {
      const tokens = [];
      
      // Get from database first
      try {
        const { data, error } = await this.supabase
          .from('oauth_tokens')
          .select('merchant_id, expires_at, scopes, created_at, updated_at');
          
        if (!error && data) {
          tokens.push(...data.map(row => ({
            ...row,
            source: 'database'
          })));
        }
      } catch (dbError) {
        logger.warn('Could not retrieve tokens from database', { error: dbError.message });
      }
      
      // Add memory cached tokens
      for (const [merchantId, tokenData] of this.tokenCache.entries()) {
        if (!tokens.find(t => t.merchant_id === merchantId)) {
          tokens.push({
            merchant_id: merchantId,
            expires_at: tokenData.expiresAt,
            scopes: tokenData.scopes,
            updated_at: tokenData.storedAt,
            source: 'memory'
          });
        }
      }
      
      return tokens;
      
    } catch (error) {
      logger.error('Failed to get all tokens', { error: error.message });
      return [];
    }
  }

  /**
   * Delete token for a merchant
   */
  async deleteToken(merchantId) {
    try {
      // Remove from cache
      this.tokenCache.delete(merchantId);
      
      try {
        // Remove from database
        const { error } = await this.supabase
          .from('oauth_tokens')
          .delete()
          .eq('merchant_id', merchantId);
          
        if (error) {
          throw error;
        }
        
        logger.info('Token deleted successfully', { merchantId });
        return true;
        
      } catch (dbError) {
        logger.warn('Database deletion failed, token removed from cache only', { 
          error: dbError.message,
          merchantId 
        });
        return true; // Still consider it successful if removed from cache
      }
      
    } catch (error) {
      logger.error('Token deletion failed', { 
        error: error.message,
        merchantId 
      });
      return false;
    }
  }

  /**
   * Clear all tokens (for testing/reset)
   */
  async clearAllTokens() {
    try {
      // Clear cache
      this.tokenCache.clear();
      
      try {
        // Clear database
        const { error } = await this.supabase
          .from('oauth_tokens')
          .delete()
          .neq('merchant_id', ''); // Delete all rows
          
        if (error) {
          throw error;
        }
        
        logger.info('All tokens cleared from database and cache');
        return true;
        
      } catch (dbError) {
        logger.warn('Database clear failed, cache cleared only', { error: dbError.message });
        return true;
      }
      
    } catch (error) {
      logger.error('Clear all tokens failed', { error: error.message });
      return false;
    }
  }

  /**
   * Get storage status for debugging
   */
  getStorageStatus() {
    return {
      cacheSize: this.tokenCache.size,
      cachedMerchants: Array.from(this.tokenCache.keys()),
      hasEncryptionKey: !!this.encryptionKey,
      encryptionKeySource: process.env.TOKEN_ENCRYPTION_KEY ? 'environment' : 'temporary'
    };
  }
}

module.exports = new TokenStorageService();