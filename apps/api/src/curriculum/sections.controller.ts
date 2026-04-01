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
  Logger
} from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'
import { CurriculumService } from './curriculum.service'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { UserRole } from '@orion/types'
import { CreateSectionDto, UpdateSectionDto } from '@orion/types'
import { Section } from '@orion/db'

@ApiTags('sections')
@Controller('sections')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
@ApiBearerAuth()
export class SectionsController {
  private readonly logger = new Logger(SectionsController.name)

  constructor(private readonly curriculumService: CurriculumService) {}

  @Post(':curriculumId/sections')
  @ApiOperation({ summary: 'Create section in curriculum' })
  @ApiResponse({ status: 201, description: 'Section created successfully' })
  createSection(
    @Param('curriculumId', new ParseUUIDPipe({ version: '4' })) curriculumId: string,
    @Body() createSectionDto: CreateSectionDto
  ): Promise<Section> {
    return this.curriculumService.createSection(curriculumId, createSectionDto)
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get section by ID' })
  @ApiResponse({ status: 200, description: 'Return section by ID' })
  findSectionById(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Query('includeMaterials') includeMaterials?: boolean
  ): Promise<Section> {
    return this.curriculumService.findSectionById(id, includeMaterials || false)
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update section by ID' })
  @ApiResponse({ status: 200, description: 'Section updated successfully' })
  updateSection(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() updateSectionDto: UpdateSectionDto
  ): Promise<Section> {
    return this.curriculumService.updateSection(id, updateSectionDto)
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete section by ID' })
  @ApiResponse({ status: 200, description: 'Section deleted successfully' })
  deleteSection(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.curriculumService.deleteSection(id)
  }

  @Patch(':id/reorder')
  @ApiOperation({ summary: 'Update section order' })
  @ApiResponse({ status: 200, description: 'Section order updated successfully' })
  updateSectionOrder(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() reorderData: { orderIndex: number }
  ): Promise<Section> {
    return this.curriculumService.updateSectionOrder(id, reorderData.orderIndex)
  }
}