import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
  ParseUUIDPipe,
  ParseBoolPipe,
  Logger
} from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags, ApiQuery } from '@nestjs/swagger'
import { CurriculumService } from './curriculum.service'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { UserRole } from '@orion/types'
import { CreateCurriculumDto, UpdateCurriculumDto } from '@orion/types'
import { Curriculum } from '@orion/db'

@ApiTags('curriculums')
@Controller('curriculums')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
@ApiBearerAuth()
export class CurriculumsController {
  private readonly logger = new Logger(CurriculumsController.name)

  constructor(private readonly curriculumService: CurriculumService) {}

  @Post(':courseId/curriculums')
  @ApiOperation({ summary: 'Create curriculum in course' })
  @ApiResponse({ status: 201, description: 'Curriculum created successfully' })
  createCurriculum(
    @Param('courseId', new ParseUUIDPipe({ version: '4' })) courseId: string,
    @Body() createCurriculumDto: CreateCurriculumDto
  ): Promise<Curriculum> {
    return this.curriculumService.createCurriculum(courseId, createCurriculumDto)
  }

  @Get(':courseId/curriculums')
  @ApiOperation({ summary: 'Get all curricula for a course' })
  @ApiQuery({ name: 'includeHierarchy', required: false, type: Boolean })
  @ApiResponse({ status: 200, description: 'Return curricula for course' })
  findCurriculaByCourse(
    @Param('courseId', new ParseUUIDPipe({ version: '4' })) courseId: string,
    @Query('includeHierarchy', new ParseBoolPipe({ optional: true })) includeHierarchy?: boolean
  ): Promise<Curriculum[]> {
    return this.curriculumService.findCurriculaByCourse(courseId, includeHierarchy || false)
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get curriculum by ID' })
  @ApiQuery({ name: 'includeHierarchy', required: false, type: Boolean })
  @ApiResponse({ status: 200, description: 'Return curriculum by ID' })
  findCurriculumById(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Query('includeHierarchy', new ParseBoolPipe({ optional: true })) includeHierarchy?: boolean
  ): Promise<Curriculum> {
    return this.curriculumService.findCurriculumById(id, includeHierarchy || false)
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update curriculum by ID' })
  @ApiResponse({ status: 200, description: 'Curriculum updated successfully' })
  updateCurriculum(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() updateCurriculumDto: UpdateCurriculumDto
  ): Promise<Curriculum> {
    return this.curriculumService.updateCurriculum(id, updateCurriculumDto)
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete curriculum by ID' })
  @ApiResponse({ status: 200, description: 'Curriculum deleted successfully' })
  deleteCurriculum(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.curriculumService.deleteCurriculum(id)
  }

  @Patch(':id/reorder')
  @ApiOperation({ summary: 'Update curriculum order' })
  @ApiResponse({ status: 200, description: 'Curriculum order updated successfully' })
  updateCurriculumOrder(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() reorderData: { orderIndex: number }
  ): Promise<Curriculum> {
    return this.curriculumService.updateCurriculumOrder(id, reorderData.orderIndex)
  }
}