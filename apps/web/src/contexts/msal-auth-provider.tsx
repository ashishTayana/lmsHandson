'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { MsalProvider, useMsal, useIsAuthenticated } from '@azure/msal-react';
import { PublicClientApplication } from '@azure/msal-browser';
import { msalConfig, loginRequest } from '@/lib/msal-config';
import { apiClient } from '@/lib/api-client';
import { UserRole } from '@/lib/api-client';
import { AuthUser } from '@/types/user.types';

// Extend Window interface to include our MSAL instance cache
declare global {
  interface Window {
    __msalPca?: PublicClientApplication;
  }
}

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  error: string | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderInnerProps {
  children: React.ReactNode;
}

// Inner provider that uses MSAL hooks
function AuthProviderInner({ children }: AuthProviderInnerProps) {
  const { instance, accounts } = useMsal();
  const isAuthenticated = useIsAuthenticated();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const authenticateWithBackend = async (azureToken: string) => {
    try {
      console.log('🔍 Starting backend authentication with token:', azureToken.substring(0, 50) + '...');
      console.log('🌐 API Client base URL:', process.env.NEXT_PUBLIC_API_URL);
      
      const authResponse = await apiClient.loginWithMicrosoft(azureToken);
      
      console.log('✅ Backend authentication successful:', authResponse);
      
      // Set user info - extract user object from response
      setUser(authResponse.user);
      setError(null);

      return authResponse;
    } catch (error) {
      console.error('❌ Backend authentication failed with error:', error);
      
      // Properly extract error message
      let errorMessage = 'Unknown error';
      if (error instanceof Error) {
        errorMessage = error.message;
      } else if (typeof error === 'string') {
        errorMessage = error;
      } else if (error && typeof error === 'object') {
        errorMessage = JSON.stringify(error);
      }
      
      console.error('❌ Error message:', errorMessage);
      console.error('❌ Full error object:', error);
      setError(`Authentication with server failed: ${errorMessage}`);
      throw error;
    }
  };

  const login = async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Use redirect flow for Auth Code + PKCE
      await instance.loginRedirect(loginRequest);
      // Note: After redirect, this function won't continue
      // The callback will be handled by the callback page
    } catch (error) {
      console.error('Login failed:', error);
      const errorMessage = error instanceof Error ? error.message : 'Login failed. Please try again.';
      setError(errorMessage);
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      setIsLoading(true);
      
      // Clear backend auth by calling logout endpoint
      try {
        await apiClient.logout();
      } catch (error) {
        console.warn('Backend logout failed:', error);
      }
      
      setUser(null);
      setError(null);

      // Logout from MSAL using redirect
      const account = accounts[0];
      if (account) {
        await instance.logoutRedirect({
          account: account,
        });
      }
    } catch (error) {
      console.error('Logout failed:', error);
      setIsLoading(false);
    }
  };

  // Handle authentication state changes with debouncing
  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    
    const handleAuth = async () => {
      if (isAuthenticated && accounts.length > 0) {
        // Only proceed if we don't already have a user to prevent loops
        if (user) {
          setIsLoading(false);
          return;
        }
        
        try {
          const account = accounts[0];
          
          console.log('🔄 Attempting silent token acquisition...');
          
          // Get access token silently for backend authentication
          const tokenResponse = await instance.acquireTokenSilent({
            ...loginRequest,
            account,
          });

          if (tokenResponse.accessToken) {
            await authenticateWithBackend(tokenResponse.accessToken);
          } else {
            throw new Error('Access token not received during silent authentication');
          }
        } catch (error) {
          console.error('Silent authentication failed:', error);
          
          // Properly extract error message
          let errorMessage = 'Session expired. Please log in again.';
          if (error instanceof Error) {
            errorMessage = error.message;
          } else if (typeof error === 'string') {
            errorMessage = error;
          } else if (error && typeof error === 'object') {
            errorMessage = JSON.stringify(error);
          }
          
          setError(errorMessage);
        }
      } else {
        setUser(null);
      }
      setIsLoading(false);
    };

    // Debounce authentication attempts to prevent rapid firing
    timeoutId = setTimeout(handleAuth, 100);
    
    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [isAuthenticated, accounts, instance, user]);

  const value: AuthContextType = {
    user,
    isLoading,
    isAuthenticated: !!user,
    login,
    logout,
    error,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

interface AuthProviderProps {
  children: React.ReactNode;
}

// Main provider that wraps everything with MsalProvider
export function AuthProvider({ children }: AuthProviderProps) {
  const [pca, setPca] = useState<PublicClientApplication | undefined>(undefined);
  const [isInitializing, setIsInitializing] = useState(false);

  useEffect(() => {
    // Only create PCA on client side and prevent multiple initialization
    if (typeof window !== 'undefined' && !isInitializing) {
      // Check if we already have a cached instance (for HMR/Fast Refresh)
      if (window.__msalPca) {
        console.log('[MSAL] Found existing instance, validating...');
        
        // Verify the instance is valid and has the same config
        try {
          const existingConfig = window.__msalPca.getConfiguration();
          if (existingConfig.auth.clientId === msalConfig.auth.clientId && 
              existingConfig.auth.authority === msalConfig.auth.authority) {
            // Instance is valid and matches current config
            console.log('[MSAL] Using existing valid instance');
            setPca(window.__msalPca);
            return;
          } else {
            // Config mismatch, clear the existing instance
            console.warn('[MSAL] Config mismatch, clearing existing instance');
            try {
              window.__msalPca.clearCache();
            } catch (clearError) {
              console.warn('[MSAL] Failed to clear cache:', clearError);
            }
            window.__msalPca = undefined;
          }
        } catch (error) {
          console.warn('[MSAL] Existing instance is invalid, clearing:', error);
          window.__msalPca = undefined;
        }
      }
      
      // Only create new instance if none exists
      if (!window.__msalPca) {
        setIsInitializing(true);
        
        try {
          console.log('[MSAL] Creating new MSAL instance...');
          const instance = new PublicClientApplication(msalConfig);
          
          // Initialize the instance before storing it
          instance.initialize().then(() => {
            console.log('[MSAL] Successfully initialized new instance');
            window.__msalPca = instance;
            setPca(instance);
            setIsInitializing(false);
          }).catch((error) => {
            console.error('[MSAL] Failed to initialize PublicClientApplication:', error);
            // Don't set as fallback to avoid broken instance
            setIsInitializing(false);
          });
        } catch (error) {
          console.error('[MSAL] Failed to create PublicClientApplication:', error);
          setIsInitializing(false);
        }
      }
    }
  }, [isInitializing]);

  // Don't render MsalProvider until we have a PCA instance
  if (!pca || isInitializing) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="space-y-2 text-center">
          <div className="text-lg">Loading authentication...</div>
          {isInitializing && (
            <div className="text-sm text-muted-foreground">Initializing MSAL...</div>
          )}
        </div>
      </div>
    );
  }

  return (
    <MsalProvider instance={pca}>
      <AuthProviderInner>
        {children}
      </AuthProviderInner>
    </MsalProvider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// Helper hook to check if user has required role
export function useRequireRole(allowedRoles: UserRole[]) {
  const { user, isAuthenticated } = useAuth();
  
  const hasRole = isAuthenticated && user && allowedRoles.includes(user.role);
  
  return {
    hasRole,
    user,
    isAuthenticated,
  };
}