/** @type {import('next').NextConfig} */
const nextConfig = {
  // Enable standalone output for Docker
  output: 'standalone',
  // Disable React Strict Mode to prevent double API calls in development
  reactStrictMode: false,
  experimental: {
    ...(process.env.NODE_ENV === 'development' && {
      forceSwcTransforms: true, // Improve HMR performance
    }),
    esmExternals: false,
  },
  transpilePackages: ['@orion/db'],
  webpack: (config, { isServer, dev }) => {
    // Handle workspace packages properly
    config.resolve.alias = {
      ...config.resolve.alias,
      '@orion/types': require.resolve('@orion/types'),
    };
    
    // CRITICAL FIX: Exclude @orion/types workspace package from HMR/loader processing
    // Pattern matches: ../../packages/types/dist/*.js (workspace package path)
    config.module.rules.unshift({
      test: /packages\/types\/dist\/.*\.js$/,
      type: 'javascript/auto',
      sideEffects: false,
      use: [] // No loaders - treat as pre-compiled external module
    });
    
    // Additional fix: Exclude from React Refresh and other Next.js loaders
    config.module.rules.forEach(rule => {
      // Target React Refresh loader specifically
      if (rule.use && Array.isArray(rule.use)) {
        rule.use.forEach(use => {
          if (use.loader && use.loader.includes('react-refresh-utils')) {
            if (!use.options) use.options = {};
            if (!use.options.exclude) use.options.exclude = [];
            use.options.exclude.push(/packages\/types\/dist/);
          }
        });
      }
      
      // Exclude from SWC and other loaders that process JS/TS files
      if (rule.test && rule.test.toString().includes('\\.(tsx|ts|js|mjs|jsx)')) {
        if (!rule.exclude) {
          rule.exclude = [];
        } else if (!Array.isArray(rule.exclude)) {
          rule.exclude = [rule.exclude];
        }
        rule.exclude.push(/packages\/types\/dist/);
      }
    });
    
    // Handle @orion/db (which can be transpiled safely)
    config.module.rules.push({
      test: /packages\/db\/dist\/.*\.js$/,
      type: 'javascript/auto',
    });
    
    return config;
  },
  images: {
    domains: ['localhost'],
    ...(process.env.NODE_ENV === 'production' && {
      domains: ['localhost', process.env.NEXT_PUBLIC_BASE_URL?.replace(/https?:\/\//, '') || ''].filter(Boolean),
    }),
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  eslint: {
    ignoreDuringBuilds: false,
  },
  // Environment-specific configuration
  env: {
    ...(process.env.NODE_ENV === 'development' && {
      CUSTOM_KEY: 'my-value',
    }),
  },
  // Dev server configuration for Replit - this applies to development mode
  ...(process.env.NODE_ENV === 'development' && {
    devIndicators: {
      buildActivity: false, // Disable build indicator for cleaner UI
      autoPrerender: false, // Reduce dev server overhead
    },
    // Allow cross-origin requests for Replit environment
    assetPrefix: undefined,
  }),
  // CORS and security headers
  async headers() {
    const headers = [
      {
        // Apply security headers to admin routes
        source: '/admin/:path*',
        headers: [
          {
            key: 'X-Frame-Options',
            value: process.env.NODE_ENV === 'production' ? 'DENY' : 'SAMEORIGIN',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
          ...(process.env.NODE_ENV === 'production' ? (() => {
            const connectSources = new Set([
              "'self'",
              'https://login.microsoftonline.com',
              'https://graph.microsoft.com'
            ])

            const apiUrl = process.env.NEXT_PUBLIC_API_URL
            if (apiUrl) {
              try {
                const apiOrigin = new URL(apiUrl).origin
                connectSources.add(apiOrigin)
              } catch (error) {
                console.warn('Invalid NEXT_PUBLIC_API_URL for CSP:', apiUrl, error)
              }
            }

            const storageUrl = process.env.S3_ENDPOINT || process.env.SUPABASE_URL
            if (storageUrl) {
              try {
                const storageOrigin = new URL(storageUrl).origin
                connectSources.add(storageOrigin)
                // Supabase public edge uses same origin with /storage/v1 endpoints
                const storageBase = storageOrigin.replace('/storage/v1', '')
                connectSources.add(storageBase)
              } catch (error) {
                console.warn('Invalid storage endpoint for CSP:', storageUrl, error)
              }
            }

            return [
              {
                key: 'Strict-Transport-Security',
                value: 'max-age=31536000; includeSubDomains; preload',
              },
              {
                key: 'Content-Security-Policy',
                value: `default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline' https://login.microsoftonline.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src ${Array.from(connectSources).join(' ')};`,
              },
            ]
          })() : []),
        ],
      },
    ];

    // Add general security headers for all routes in production
    if (process.env.NODE_ENV === 'production') {
      headers.push({
        source: '/(.*)',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
        ],
      });
    }

    return headers;
  },
  // Environment-specific rewrites
  async rewrites() {
    const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    return [
      {
        source: '/api/:path*',
        destination: `${backendUrl}/:path*`,
      },
    ];
  },
}

// Simple environment validation for required variables
if (typeof window === 'undefined') {
  const requiredEnvVars = [
    'NEXT_PUBLIC_AZURE_CLIENT_ID',
    'NEXT_PUBLIC_AZURE_TENANT_ID', 
    'NEXT_PUBLIC_API_URL'
  ];
  
  const missing = requiredEnvVars.filter(varName => !process.env[varName]);
  
  if (missing.length > 0) {
    if (process.env.NODE_ENV === 'production') {
      console.error('❌ Missing required environment variables:', missing.join(', '));
      process.exit(1);
    } else {
      console.warn('⚠️ Missing environment variables in development:', missing.join(', '));
      console.warn('Application may not work properly without these variables');
    }
  } else {
    console.log('✅ All required web environment variables are present');
  }
}

module.exports = nextConfig
