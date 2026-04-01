import { DataSource } from 'typeorm'
import { Test } from '@nestjs/testing'
import { getTypeOrmConfig } from '@orion/db'
import { AppModule } from '../../src/app.module'

// Global test database connection
let testDataSource: DataSource

export default async () => {
  console.log('Starting global test setup...')
  
  // Set test environment variables
  process.env.NODE_ENV = 'test'
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL
  
  // Initialize test database connection
  const config = getTypeOrmConfig()
  testDataSource = new DataSource({
    ...config,
    // Ensure we have synchronize enabled for tests
    synchronize: true,
    dropSchema: false,
    logging: false,
  })

  try {
    await testDataSource.initialize()
    console.log('Test database connection established')
    
    // Store the connection globally for other test files
    global.testDataSource = testDataSource
  } catch (error) {
    console.error('Failed to initialize test database:', error)
    throw error
  }
}

export { testDataSource }