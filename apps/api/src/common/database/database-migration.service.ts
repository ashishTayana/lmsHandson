import { Injectable, Logger, OnModuleInit } from '@nestjs/common'
import { InjectDataSource } from '@nestjs/typeorm'
import { DataSource } from 'typeorm'

const DISABLE_VALUES = new Set(['false', '0', 'off', 'no'])

@Injectable()
export class DatabaseMigrationService implements OnModuleInit {
  private readonly logger = new Logger(DatabaseMigrationService.name)

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async onModuleInit(): Promise<void> {
    if (!this.shouldRunMigrations()) {
      this.logger.log('Automatic migrations disabled via DB_RUN_MIGRATIONS_ON_BOOT. Skipping run.')
      return
    }

    try {
      this.logger.log('Running pending database migrations…')
      const results = await this.dataSource.runMigrations({ transaction: 'all' })
      if (results.length === 0) {
        this.logger.log('No pending migrations to run.')
      } else {
        results.forEach(result => this.logger.log(`Applied migration: ${result.name}`))
      }
    } catch (error) {
      this.logger.error('Failed to run database migrations on startup', error as Error)
      throw error
    }
  }

  private shouldRunMigrations(): boolean {
    const flag = process.env.DB_RUN_MIGRATIONS_ON_BOOT
    if (!flag) {
      return true
    }

    return !DISABLE_VALUES.has(flag.trim().toLowerCase())
  }
}
