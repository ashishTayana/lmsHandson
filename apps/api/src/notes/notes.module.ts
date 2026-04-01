import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Note, User } from '@orion/db'
import { UploadModule } from '../upload/upload.module'
import { NotesService } from './notes.service'
import { NotesController } from './notes.controller'

@Module({
  imports: [
    TypeOrmModule.forFeature([Note, User]),
    UploadModule,
  ],
  providers: [NotesService],
  controllers: [NotesController],
  exports: [NotesService],
})
export class NotesModule {}
