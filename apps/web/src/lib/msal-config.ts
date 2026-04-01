import { Configuration, LogLevel } from '@azure/msal-browser';

// Get Replit frontend URL
const getBaseUrl = () => {
  // On Replit, use the REPLIT_DEV_DOMAIN
  if (typeof window !== 'undefined' && window.location.hostname.includes('replit.dev')) {
    return `https://${window.location.hostname}`;
  }
  // Fallback to environment variable or localhost for development
  return process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:5000';
};

export const msalConfig: Configuration = {
  auth: {
    clientId: process.env.NEXT_PUBLIC_AZURE_CLIENT_ID || '',
    authority: `https://login.microsoftonline.com/${process.env.NEXT_PUBLIC_AZURE_TENANT_ID}/v2.0`,
    redirectUri: `${getBaseUrl()}/admin/auth/callback`,
    postLogoutRedirectUri: `${getBaseUrl()}/admin/login`,
    navigateToLoginRequestUrl: false,
  },
  cache: {
    cacheLocation: 'sessionStorage',
    storeAuthStateInCookie: false,
  },
  system: {
    allowRedirectInIframe: false, // Prevent iframe redirect issues
    windowHashTimeout: 60000,
    iframeHashTimeout: 6000,
    loggerOptions: {
      loggerCallback: (level, message, containsPii) => {
        if (containsPii) return;
        switch (level) {
          case LogLevel.Error:
            console.error('[MSAL]', message);
            break;
          case LogLevel.Warning:
            console.warn('[MSAL]', message);
            break;
          case LogLevel.Info:
            console.info('[MSAL]', message);
            break;
          case LogLevel.Verbose:
            console.debug('[MSAL]', message);
            break;
          default:
            console.log('[MSAL]', message);
            break;
        }
      },
      logLevel: LogLevel.Warning,
    },
  },
};

// Define scopes as per requirements: openid, profile, email, offline_access, API audience
export const loginRequest = {
  scopes: [
    'openid',
    'profile', 
    'email',
    'offline_access',
    // Use the exact API audience from environment variable
    'api://62cbe778-2e7e-49f3-a659-c6b59bfc6a7f/access_as_user'
  ],
  prompt: 'select_account' as const,
  forceRefresh: false,
};

export const graphConfig = {
  graphMeEndpoint: 'https://graph.microsoft.com/v1.0/me',
};

