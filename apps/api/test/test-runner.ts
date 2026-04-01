#!/usr/bin/env node
/**
 * Test runner script for Batch Operations E2E Tests
 * 
 * This script runs all batch-related e2e tests in sequence to avoid
 * database conflicts and provides comprehensive test reporting.
 */

import { spawn } from 'child_process'
import * as path from 'path'
import * as fs from 'fs'

interface TestResult {
  suiteName: string
  passed: boolean
  output: string
  duration: number
  error?: string
}

interface TestSummary {
  totalSuites: number
  passedSuites: number
  failedSuites: number
  totalTests: number
  totalDuration: number
  results: TestResult[]
}

const TEST_SUITES = [
  {
    name: 'Authentication & CRUD Operations',
    file: 'batches.e2e-spec.ts',
    description: 'Tests authentication, authorization, and basic CRUD operations'
  },
  {
    name: 'Enrollment Management',
    file: 'batch-enrollments.e2e-spec.ts',
    description: 'Tests learner enrollment and management operations'
  },
  {
    name: 'Input Validation & Error Handling',
    file: 'batch-validation.e2e-spec.ts',
    description: 'Tests input validation and comprehensive error handling'
  },
  {
    name: 'Statistics & Filtering',
    file: 'batch-statistics.e2e-spec.ts',
    description: 'Tests batch statistics calculations and filtering operations'
  }
]

class BatchTestRunner {
  private results: TestResult[] = []
  
  async runAllTests(): Promise<TestSummary> {
    console.log('🚀 Starting Batch Operations E2E Test Suite')
    console.log('=' .repeat(60))
    
    const startTime = Date.now()
    
    for (const suite of TEST_SUITES) {
      await this.runTestSuite(suite)
    }
    
    const totalDuration = Date.now() - startTime
    
    return this.generateSummary(totalDuration)
  }
  
  private async runTestSuite(suite: { name: string; file: string; description: string }): Promise<void> {
    console.log(`\n📋 Running: ${suite.name}`)
    console.log(`📝 ${suite.description}`)
    console.log('-'.repeat(50))
    
    const startTime = Date.now()
    
    return new Promise((resolve) => {
      const testProcess = spawn('npm', ['run', 'test:e2e', '--', `--testPathPattern=${suite.file}`], {
        cwd: process.cwd(),
        stdio: ['pipe', 'pipe', 'pipe'],
        env: {
          ...process.env,
          NODE_ENV: 'test'
        }
      })
      
      let output = ''
      let errorOutput = ''
      
      testProcess.stdout.on('data', (data) => {
        const chunk = data.toString()
        output += chunk
        process.stdout.write(chunk)
      })
      
      testProcess.stderr.on('data', (data) => {
        const chunk = data.toString()
        errorOutput += chunk
        process.stderr.write(chunk)
      })
      
      testProcess.on('close', (code) => {
        const duration = Date.now() - startTime
        const passed = code === 0
        
        const result: TestResult = {
          suiteName: suite.name,
          passed,
          output: output + errorOutput,
          duration,
          error: passed ? undefined : `Process exited with code ${code}`
        }
        
        this.results.push(result)
        
        console.log(`${passed ? '✅' : '❌'} ${suite.name} ${passed ? 'PASSED' : 'FAILED'} (${(duration / 1000).toFixed(2)}s)`)
        
        resolve()
      })
      
      testProcess.on('error', (error) => {
        const duration = Date.now() - startTime
        
        const result: TestResult = {
          suiteName: suite.name,
          passed: false,
          output: '',
          duration,
          error: error.message
        }
        
        this.results.push(result)
        
        console.log(`❌ ${suite.name} FAILED (Error: ${error.message})`)
        
        resolve()
      })
    })
  }
  
  private generateSummary(totalDuration: number): TestSummary {
    const passedSuites = this.results.filter(r => r.passed).length
    const failedSuites = this.results.filter(r => !r.passed).length
    
    // Extract test counts from Jest output (rough estimation)
    const totalTests = this.results.reduce((sum, result) => {
      const matches = result.output.match(/(\d+) passing/g)
      if (matches) {
        return sum + matches.reduce((testSum, match) => {
          const num = parseInt(match.match(/(\d+)/)?.[1] || '0')
          return testSum + num
        }, 0)
      }
      return sum
    }, 0)
    
    return {
      totalSuites: this.results.length,
      passedSuites,
      failedSuites,
      totalTests,
      totalDuration,
      results: this.results
    }
  }
  
  private printSummary(summary: TestSummary): void {
    console.log('\n' + '='.repeat(60))
    console.log('📊 BATCH OPERATIONS E2E TEST SUMMARY')
    console.log('='.repeat(60))
    
    console.log(`Total Test Suites: ${summary.totalSuites}`)
    console.log(`Passed: ${summary.passedSuites} ✅`)
    console.log(`Failed: ${summary.failedSuites} ${summary.failedSuites > 0 ? '❌' : ''}`)
    console.log(`Total Tests: ${summary.totalTests}`)
    console.log(`Total Duration: ${(summary.totalDuration / 1000).toFixed(2)}s`)
    
    if (summary.failedSuites > 0) {
      console.log('\n❌ FAILED SUITES:')
      summary.results
        .filter(r => !r.passed)
        .forEach(result => {
          console.log(`  • ${result.suiteName}`)
          if (result.error) {
            console.log(`    Error: ${result.error}`)
          }
        })
    }
    
    console.log('\n📋 DETAILED RESULTS:')
    summary.results.forEach(result => {
      const status = result.passed ? '✅ PASSED' : '❌ FAILED'
      const duration = (result.duration / 1000).toFixed(2)
      console.log(`  ${status} | ${result.suiteName} | ${duration}s`)
    })
    
    const overallStatus = summary.failedSuites === 0 ? '✅ ALL TESTS PASSED' : '❌ SOME TESTS FAILED'
    console.log(`\n${overallStatus}`)
    console.log('='.repeat(60))
  }
  
  async run(): Promise<number> {
    try {
      const summary = await this.runAllTests()
      this.printSummary(summary)
      
      // Generate test report file
      await this.generateTestReport(summary)
      
      return summary.failedSuites === 0 ? 0 : 1
    } catch (error) {
      console.error('❌ Test runner failed:', error)
      return 1
    }
  }
  
  private async generateTestReport(summary: TestSummary): Promise<void> {
    const reportPath = path.join(process.cwd(), 'test-results', 'batch-e2e-report.json')
    const reportDir = path.dirname(reportPath)
    
    // Ensure report directory exists
    if (!fs.existsSync(reportDir)) {
      fs.mkdirSync(reportDir, { recursive: true })
    }
    
    const report = {
      timestamp: new Date().toISOString(),
      summary,
      environment: {
        nodeVersion: process.version,
        platform: process.platform,
        cwd: process.cwd()
      }
    }
    
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2))
    console.log(`\n📄 Test report saved to: ${reportPath}`)
  }
}

// Run the test suite if this file is executed directly
if (require.main === module) {
  const runner = new BatchTestRunner()
  runner.run().then(exitCode => {
    process.exit(exitCode)
  }).catch(error => {
    console.error('Fatal error:', error)
    process.exit(1)
  })
}

export { BatchTestRunner }