'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useMsal } from '@azure/msal-react';
import { Loader2, AlertCircle } from 'lucide-react';
import { loginRequest } from '@/lib/msal-config';
import { apiClient } from '@/lib/api-client';
import { UserRole } from '@/lib/api-client';

export default function AuthCallbackPage() {
  const router = useRouter();
  const { instance } = useMsal();
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string>('Processing authentication...');
  const hasProcessedRef = useRef(false);

  useEffect(() => {
    const handleCallback = async () => {
      // Guard against multiple POSTs
      if (hasProcessedRef.current) {
        console.info('Already processed callback, skipping');
        return;
      }
      
      // Check sessionStorage guard
      if (sessionStorage.getItem('msal_cb_done') === '1') {
        console.info('Callback already processed in this session, skipping');
        return;
      }
      
      try {
        hasProcessedRef.current = true;
        setStatus('Handling Microsoft redirect...');
        
        // Handle the redirect promise first
        const response = await instance.handleRedirectPromise();
        
        if (response && response.account) {
          setStatus('Acquiring tokens...');
          
          // Acquire token silently with the required scopes
          const tokenResponse = await instance.acquireTokenSilent({
            ...loginRequest,
            account: response.account,
          });

          console.info('MSAL scopes:', loginRequest.scopes);

          if (tokenResponse.accessToken) {
            await authenticateWithBackend(tokenResponse.accessToken, tokenResponse.idToken);
          } else {
            throw new Error('Access token not received from Microsoft');
          }
        } else {
          // No response from redirect, check if we have cached accounts
          setStatus('Checking existing session...');
          
          const accounts = instance.getAllAccounts();
          if (accounts.length > 0) {
            const account = accounts[0];
            
            // Try to get token silently for existing account
            const tokenResponse = await instance.acquireTokenSilent({
              ...loginRequest,
              account,
            });

            if (tokenResponse.accessToken) {
              await authenticateWithBackend(tokenResponse.accessToken, tokenResponse.idToken);
            } else {
              throw new Error('No valid session found, please sign in again');
            }
          } else {
            throw new Error('No authentication data found, please sign in again');
          }
        }
      } catch (error) {
        hasProcessedRef.current = false; // Reset on error
        sessionStorage.removeItem('msal_cb_done'); // Reset guard on error
        console.error('Callback error:', error);
        
        let errorMessage = 'Authentication failed. Please try again.';
        if (error instanceof Error) {
          errorMessage = error.message;
        } else if (typeof error === 'string') {
          errorMessage = error;
        } else if (error && typeof error === 'object') {
          errorMessage = (error as any).message || JSON.stringify(error);
        }
        
        setError(errorMessage);
        setStatus('Authentication failed');
        
        // Redirect to login after a delay
        setTimeout(() => {
          router.push('/admin/login?error=' + encodeURIComponent(errorMessage));
        }, 3000);
      }
    };

    const authenticateWithBackend = async (accessToken: string, idToken?: string) => {
      setStatus('Authenticating with backend...');
      
      // Create timeout controller for API call
      const abortController = new AbortController();
      const timeoutId = setTimeout(() => {
        abortController.abort();
      }, 15000); // 15 second timeout
      
      try {
        // POST BOTH tokens to backend with timeout
        const authResponse = await apiClient.loginWithMicrosoft(
          accessToken,
          idToken
        );
        
        clearTimeout(timeoutId);
        
        // Only mark as processed AFTER successful backend response
        sessionStorage.setItem('msal_cb_done', '1');
        console.info('Authentication successful, marked as processed');
        
        if (authResponse.user) {
          setStatus('Redirecting based on role...');
          
          // Route by role as specified
          if (authResponse.user.role === UserRole.ADMIN) {
            router.push('/admin/courses');
          } else if (authResponse.user.role === UserRole.INSTRUCTOR || authResponse.user.role === UserRole.ASSESSOR) {
            router.push('/teaching'); // Route instructors and assessors to teaching workspace
          } else {
            router.push('/admin/dashboard'); // Fallback
          }
        } else {
          throw new Error('User data not received from backend');
        }
      } catch (apiError) {
        clearTimeout(timeoutId);
        throw apiError;
      }
    };

    handleCallback();
  }, [instance, router]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4 max-w-md mx-auto">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto" />
          <h1 className="text-xl font-semibold text-red-600">Authentication Failed</h1>
          <p className="text-muted-foreground">{error}</p>
          <p className="text-sm text-muted-foreground">Redirecting to login page...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center space-y-4">
        <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
        <h1 className="text-xl font-semibold">Processing Authentication</h1>
        <p className="text-muted-foreground">{status}</p>
      </div>
    </div>
  );
}