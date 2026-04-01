const sharedConfig = require('@orion/config/tailwind')

/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ['class'],
    ...sharedConfig,
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  plugins: [...(sharedConfig.plugins || []), require("tailwindcss-animate")],
    theme: {
        extend: {
                borderRadius: {
                        lg: 'var(--radius)',
                        md: 'calc(var(--radius) - 2px)',
                        sm: 'calc(var(--radius) - 4px)'
                },
                colors: {
                        background: 'hsl(var(--background))',
                        foreground: 'hsl(var(--foreground))',
                        card: {
                                DEFAULT: 'hsl(var(--card))',
                                foreground: 'hsl(var(--card-foreground))'
                        },
                        popover: {
                                DEFAULT: 'hsl(var(--popover))',
                                foreground: 'hsl(var(--popover-foreground))'
                        },
                        primary: {
                                DEFAULT: 'hsl(var(--primary))',
                                foreground: 'hsl(var(--primary-foreground))',
                                50: 'hsl(var(--primary-50))',
                                100: 'hsl(var(--primary-100))',
                                500: 'hsl(var(--primary-500))',
                                600: 'hsl(var(--primary-600))',
                                700: 'hsl(var(--primary-700))'
                        },
                        secondary: {
                                DEFAULT: 'hsl(var(--secondary))',
                                foreground: 'hsl(var(--secondary-foreground))'
                        },
                        muted: {
                                DEFAULT: 'hsl(var(--muted))',
                                foreground: 'hsl(var(--muted-foreground))'
                        },
                        accent: {
                                DEFAULT: 'hsl(var(--accent))',
                                foreground: 'hsl(var(--accent-foreground))'
                        },
                        destructive: {
                                DEFAULT: 'hsl(var(--destructive))',
                                foreground: 'hsl(var(--destructive-foreground))'
                        },
                        border: 'hsl(var(--border))',
                        input: 'hsl(var(--input))',
                        ring: 'hsl(var(--ring))',
                        chart: {
                                '1': 'hsl(var(--chart-1))',
                                '2': 'hsl(var(--chart-2))',
                                '3': 'hsl(var(--chart-3))',
                                '4': 'hsl(var(--chart-4))',
                                '5': 'hsl(var(--chart-5))'
                        },
                        // Custom glass theme colors
                        surface: {
                                100: 'hsl(var(--surface-100))',
                                200: 'hsl(var(--surface-200))',
                                300: 'hsl(var(--surface-300))'
                        },
                        'text-primary-custom': '#1A1D21',
                        'text-secondary-custom': '#6B7280',
                        'text-accent': '#00D1FF',
                        'text-muted-custom': '#9CA3AF'
                },
                backdropBlur: {
                        xs: '2px',
                        '3xl': '64px'
                },
                animation: {
                        'fade-in': 'fadeIn 0.3s ease-out forwards',
                        'slide-up': 'slideUp 0.4s ease-out forwards',
                        'clean-pulse': 'fadeIn 0.3s ease-out',
                        'shimmer': 'shimmer 2s infinite'
                },
                fontFamily: {
                        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
                        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace']
                }
        }
    }
}