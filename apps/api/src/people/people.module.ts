import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { User } from '@orion/db'
import { PeopleController } from './people.controller'
import { PeopleService } from './people.service'

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  controllers: [PeopleController],
  providers: [PeopleService],
  exports: [PeopleService]
})
export class PeopleModule {}