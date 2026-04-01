import { Controller, Get, Query, UseGuards } from '@nestjs/common'
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger'
import { AuthGuard } from '@nestjs/passport'
import { PeopleService } from './people.service'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { UserRole } from '@orion/types'

export enum PersonStatus {
  CANDIDATE_FREE = 'CANDIDATE_FREE',
  CANDIDATE_PAID = 'CANDIDATE_PAID'
}

export interface PersonDto {
  id: string
  name: string
  email: string
  status: PersonStatus
}

@ApiTags('People')
@Controller('people')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
@ApiBearerAuth()
export class PeopleController {
  constructor(private readonly peopleService: PeopleService) {}

  @Get()
  @ApiOperation({ summary: 'Search people with optional status filtering' })
  @ApiQuery({ name: 'search', required: false, type: String, description: 'Search by name or email' })
  @ApiQuery({ name: 'status', required: false, enum: PersonStatus, description: 'Filter by person status' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (default: 20)' })
  @ApiResponse({ 
    status: 200, 
    description: 'Return paginated list of people',
    schema: {
      example: {
        data: [{
          id: '550e8400-e29b-41d4-a716-446655440000',
          name: 'John Doe',
          email: 'john.doe@example.com',
          status: 'CANDIDATE_FREE'
        }],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1
      }
    }
  })
  async searchPeople(
    @Query('search') search?: string,
    @Query('status') status?: PersonStatus,
    @Query('page') page?: number,
    @Query('limit') limit?: number
  ) {
    return this.peopleService.searchPeople({
      search,
      status,
      page: page || 1,
      limit: limit || 20
    })
  }
}