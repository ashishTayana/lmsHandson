import { QueryRunner } from 'typeorm'

// Set up test timeout and environment
jest.setTimeout(30000)

// Global test utilities
declare global {
  var testDataSource: import('typeorm').DataSource
  
  namespace NodeJS {
    interface Global {
      testDataSource: import('typeorm').DataSource
    }
  }
}

// Clean database before each test
beforeEach(async () => {
  if (!global.testDataSource) return
  
  const queryRunner: QueryRunner = global.testDataSource.createQueryRunner()
  
  try {
    await queryRunner.connect()
    
    // Disable foreign key checks
    await queryRunner.query('SET foreign_key_checks = 0')
    
    // Get all table names
    const tables = await queryRunner.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = DATABASE()
    `)
    
    // Truncate all tables
    for (const table of tables) {
      if (table.TABLE_NAME && !table.TABLE_NAME.includes('migration')) {
        await queryRunner.query(`TRUNCATE TABLE \`${table.TABLE_NAME}\``)
      }
    }
    
    // Re-enable foreign key checks
    await queryRunner.query('SET foreign_key_checks = 1')
  } catch (error) {
    console.warn('Database cleanup failed:', error)
  } finally {
    await queryRunner.release()
  }
})