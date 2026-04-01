import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { BatchesService } from './batches.service'
import { BatchesController } from './batches.controller'
import { Batch, Course, Enrollment, User, MaterialProgress } from '@orion/db'

@Module({
  imports: [
    TypeOrmModule.forFeature([Batch, Course, Enrollment, User, MaterialProgress])
  ],
  controllers: [BatchesController],
  providers: [BatchesService],
  exports: [BatchesService]
})
export class BatchesModule {}