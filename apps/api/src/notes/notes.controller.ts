import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Request, UseGuards } from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { UserRole } from '@orion/types'
import { NotesService } from './notes.service'
import { CreateNoteDto, UpdateNoteDto } from '@orion/types/dto'

@ApiTags('Learner Notes')
@ApiBearerAuth()
@Controller('users/:learnerId/notes')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.ADMIN)
export class NotesController {
  constructor(private readonly notesService: NotesService) {}

  @Get()
  @ApiOperation({ summary: 'List learner notes' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async listNotes(
    @Param('learnerId', new ParseUUIDPipe({ version: '4' })) learnerId: string,
    @Query('page') pageParam?: string,
    @Query('limit') limitParam?: string,
  ) {
    const page = pageParam ? parseInt(pageParam, 10) : 1
    const limit = limitParam ? parseInt(limitParam, 10) : 10
    return this.notesService.listNotes(learnerId, page, limit)
  }

  @Post()
  @ApiOperation({ summary: 'Create learner note' })
  @ApiResponse({ status: 201, description: 'Note created successfully' })
  async createNote(
    @Param('learnerId', new ParseUUIDPipe({ version: '4' })) learnerId: string,
    @Body() body: CreateNoteDto,
    @Request() req: any,
  ) {
    const adminId: string = req.user?.sub || req.user?.userId
    return this.notesService.createNote(learnerId, adminId, body)
  }

  @Patch(':noteId')
  @ApiOperation({ summary: 'Update learner note' })
  async updateNote(
    @Param('learnerId', new ParseUUIDPipe({ version: '4' })) learnerId: string,
    @Param('noteId', new ParseUUIDPipe({ version: '4' })) noteId: string,
    @Body() body: UpdateNoteDto,
    @Request() req: any,
  ) {
    const adminId: string = req.user?.sub || req.user?.userId
    return this.notesService.updateNote(learnerId, adminId, noteId, body)
  }

  @Delete(':noteId')
  @ApiOperation({ summary: 'Delete learner note' })
  async deleteNote(
    @Param('learnerId', new ParseUUIDPipe({ version: '4' })) learnerId: string,
    @Param('noteId', new ParseUUIDPipe({ version: '4' })) noteId: string,
    @Request() req: any,
  ) {
    const adminId: string = req.user?.sub || req.user?.userId
    await this.notesService.deleteNote(learnerId, adminId, noteId)
    return { success: true }
  }
}
