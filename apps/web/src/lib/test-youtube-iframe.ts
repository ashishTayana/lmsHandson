/**
 * Test script for YouTube iframe validation
 * This file tests various scenarios for security and functionality
 */

import { sanitizeYouTubeIframe, quickValidateYouTubeIframe } from './youtube-iframe-utils'

// Types for test case expected results
type TestExpectedResult = 
  | { isValid: boolean }
  | { isValid: boolean; error: RegExp }
  | { isValid: boolean; shouldNotContain: string[] }

interface TestCase {
  name: string
  input: string
  expected: TestExpectedResult
}

// Test cases for comprehensive validation
export const testCases = {
  valid: [
    {
      name: 'Standard YouTube embed',
      input: `<iframe width="560" height="315" src="https://www.youtube.com/embed/dQw4w9WgXcQ" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`,
      expected: { isValid: true }
    },
    {
      name: 'Minimal YouTube embed',
      input: `<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>`,
      expected: { isValid: true }
    },
    {
      name: 'YouTube embed with parameters',
      input: `<iframe width="560" height="315" src="https://www.youtube.com/embed/dQw4w9WgXcQ?si=example&rel=0" title="Test video" frameborder="0" allowfullscreen></iframe>`,
      expected: { isValid: true }
    }
  ],

  invalid: [
    {
      name: 'Missing iframe tag',
      input: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      expected: { isValid: false, error: /iframe format/ }
    },
    {
      name: 'Non-YouTube domain',
      input: `<iframe src="https://malicious-site.com/embed/dQw4w9WgXcQ"></iframe>`,
      expected: { isValid: false, error: /YouTube embed URL/ }
    },
    {
      name: 'Missing src attribute',
      input: `<iframe width="560" height="315"></iframe>`,
      expected: { isValid: false, error: /missing src/ }
    },
    {
      name: 'Invalid video ID',
      input: `<iframe src="https://www.youtube.com/embed/invalid"></iframe>`,
      expected: { isValid: false, error: /video ID/ }
    }
  ],

  security: [
    {
      name: 'XSS attempt with onclick',
      input: `<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ" onclick="alert('xss')"></iframe>`,
      expected: { isValid: true, shouldNotContain: ['onclick', 'alert'] }
    },
    {
      name: 'XSS attempt with javascript:',
      input: `<iframe src="javascript:alert('xss')"></iframe>`,
      expected: { isValid: false, error: /YouTube embed URL/ }
    },
    {
      name: 'XSS attempt with onload',
      input: `<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ" onload="malicious()"></iframe>`,
      expected: { isValid: true, shouldNotContain: ['onload', 'malicious'] }
    },
    {
      name: 'XSS attempt in allow attribute',
      input: `<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ" allow="microphone; camera; javascript:alert(1)"></iframe>`,
      expected: { isValid: true, shouldNotContain: ['javascript', 'alert'] }
    }
  ],

  malformed: [
    {
      name: 'Unclosed iframe tag',
      input: `<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ">`,
      expected: { isValid: false, error: /iframe format/ }
    },
    {
      name: 'Multiple iframe tags',
      input: `<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe><iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>`,
      expected: { isValid: true } // Should process the first valid iframe
    },
    {
      name: 'Empty input',
      input: '',
      expected: { isValid: false, error: /No iframe code/ }
    },
    {
      name: 'Non-string input',
      input: null as any,
      expected: { isValid: false, error: /No iframe code/ }
    }
  ]
}

/**
 * Run all test cases and report results
 */
export function runTests(): { passed: number, failed: number, results: any[] } {
  const results: any[] = []
  let passed = 0
  let failed = 0

  console.log('🧪 Starting YouTube iframe validation tests...\n')

  // Test all categories
  Object.entries(testCases).forEach(([category, tests]) => {
    console.log(`📂 Testing ${category.toUpperCase()} cases:`)
    
    tests.forEach(test => {
      try {
        // Run quick validation
        const quickResult = quickValidateYouTubeIframe(test.input)
        
        // Run full sanitization
        const fullResult = sanitizeYouTubeIframe(test.input)
        
        // Check expected results
        const testResult = {
          name: test.name,
          category,
          input: test.input.length > 100 ? test.input.substring(0, 100) + '...' : test.input,
          quickResult,
          fullResult,
          passed: true,
          issues: [] as string[]
        }

        // Validate expected isValid
        if (fullResult.isValid !== test.expected.isValid) {
          testResult.passed = false
          testResult.issues.push(`Expected isValid: ${test.expected.isValid}, got: ${fullResult.isValid}`)
        }

        // Validate expected error pattern
        if ('error' in test.expected && test.expected.error && fullResult.error) {
          if (!test.expected.error.test(fullResult.error)) {
            testResult.passed = false
            testResult.issues.push(`Error doesn't match pattern: ${fullResult.error}`)
          }
        }

        // Check security: ensure dangerous content is not in sanitized HTML
        if ('shouldNotContain' in test.expected && test.expected.shouldNotContain && fullResult.sanitizedHtml) {
          test.expected.shouldNotContain.forEach((dangerous: string) => {
            if (fullResult.sanitizedHtml!.toLowerCase().includes(dangerous.toLowerCase())) {
              testResult.passed = false
              testResult.issues.push(`Dangerous content "${dangerous}" found in sanitized HTML`)
            }
          })
        }

        if (testResult.passed) {
          console.log(`  ✅ ${test.name}`)
          passed++
        } else {
          console.log(`  ❌ ${test.name}`)
          console.log(`     Issues: ${testResult.issues.join(', ')}`)
          failed++
        }

        results.push(testResult)

      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        console.log(`  💥 ${test.name} - Error: ${errorMessage}`)
        failed++
        results.push({
          name: test.name,
          category,
          passed: false,
          error: errorMessage,
          issues: ['Test execution error']
        })
      }
    })
    console.log('')
  })

  console.log(`📊 Test Results: ${passed} passed, ${failed} failed\n`)

  return { passed, failed, results }
}

/**
 * Test specific security scenarios
 */
export function testSecurity(): void {
  console.log('🔒 Security Testing:')
  
  // Test XSS prevention
  const xssAttempts = [
    '<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ" onload="alert(1)"></iframe>',
    '<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ" onclick="window.open(\'evil.com\')"></iframe>',
    '<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ" style="background: url(javascript:alert(1))"></iframe>'
  ]

  xssAttempts.forEach((attempt, index) => {
    const result = sanitizeYouTubeIframe(attempt)
    if (result.isValid && result.sanitizedHtml) {
      const dangerous = ['onload', 'onclick', 'javascript:', 'alert', 'window.open']
      const found = dangerous.filter(d => result.sanitizedHtml!.toLowerCase().includes(d))
      
      if (found.length === 0) {
        console.log(`  ✅ XSS Test ${index + 1}: Dangerous content removed`)
      } else {
        console.log(`  ❌ XSS Test ${index + 1}: Found dangerous content: ${found.join(', ')}`)
      }
    }
  })
}

// Export for manual testing
export default {
  runTests,
  testSecurity,
  testCases
}