import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Note, NoteAttachment, User } from '@orion/db'
import { UserRole } from '@orion/types'
import { CreateNoteDto, UpdateNoteDto, NOTE_ATTACHMENT_ALLOWED_MIME_TYPES, NoteAttachmentDto } from '@orion/types/dto'
import { UploadService } from '../upload/upload.service'

const MAX_ATTACHMENT_SIZE = 25 * 1024 * 1024 // 25 MB

@Injectable()
export class NotesService {
  private readonly logger = new Logger(NotesService.name)
  private readonly allowedMimeTypes = new Set<string>(NOTE_ATTACHMENT_ALLOWED_MIME_TYPES)

  constructor(
    @InjectRepository(Note)
    private readonly notesRepository: Repository<Note>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly uploadService: UploadService,
  ) {}

  async listNotes(learnerId: string, page: number = 1, limit: number = 10) {
    const safePage = Math.max(1, page)
    const safeLimit = Math.min(Math.max(1, limit), 50)

    await this.ensureLearnerExists(learnerId)

    const [notes, total] = await this.notesRepository.findAndCount({
      where: { learnerId },
      order: { createdAt: 'DESC' },
      relations: { createdBy: true },
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    })

    const totalPages = total === 0 ? 1 : Math.ceil(total / safeLimit)

    return {
      data: notes.map(note => this.mapNote(note)),
      total,
      page: safePage,
      limit: safeLimit,
      totalPages,
    }
  }

  async createNote(learnerId: string, adminId: string, dto: CreateNoteDto) {
    const [learner, admin] = await Promise.all([
      this.ensureLearnerExists(learnerId),
      this.ensureAdminUser(adminId),
    ])

    if (!dto.noteDescription?.trim()) {
      throw new BadRequestException('noteDescription is required')
    }

    const attachments = this.validateAttachments(dto.attachments ?? [])

    const note = this.notesRepository.create({
      learnerId: learner.id,
      createdById: admin.id,
      noteDescription: dto.noteDescription.trim(),
      attachments,
    })

    const saved = await this.notesRepository.save(note)

    const persisted = await this.notesRepository.findOne({
      where: { id: saved.id },
      relations: { createdBy: true },
    })

    if (!persisted) {
      throw new NotFoundException('Note was not persisted')
    }

    return this.mapNote(persisted)
  }

  async updateNote(learnerId: string, adminId: string, noteId: string, dto: UpdateNoteDto) {
    await this.ensureAdminUser(adminId)
    await this.ensureLearnerExists(learnerId)

    const note = await this.notesRepository.findOne({
      where: { id: noteId, learnerId },
    })

    if (!note) {
      throw new NotFoundException('Note not found')
    }

    const nextDescription = dto.noteDescription?.trim()
    if (dto.noteDescription !== undefined && !nextDescription) {
      throw new BadRequestException('noteDescription cannot be empty')
    }

    let updatedAttachments: NoteAttachment[] | undefined
    if (dto.attachments) {
      updatedAttachments = this.validateAttachments(dto.attachments)
    }

    const previousAttachmentKeys = new Set(note.attachments?.map(attachment => attachment.key) || [])

    if (nextDescription) {
      note.noteDescription = nextDescription
    }
    if (updatedAttachments) {
      note.attachments = updatedAttachments
    }

    const updated = await this.notesRepository.save(note)

    const reloaded = await this.notesRepository.findOne({
      where: { id: updated.id },
      relations: { createdBy: true },
    })

    if (!reloaded) {
      throw new NotFoundException('Updated note could not be reloaded')
    }

    if (updatedAttachments) {
      const remainingKeys = new Set(updatedAttachments.map(attachment => attachment.key))
      const removedKeys = [...previousAttachmentKeys].filter(key => !remainingKeys.has(key))
      if (removedKeys.length > 0) {
        await this.uploadService.deleteFiles(removedKeys)
      }
    }

    return this.mapNote(reloaded)
  }

  async deleteNote(learnerId: string, adminId: string, noteId: string): Promise<void> {
    await this.ensureAdminUser(adminId)
    await this.ensureLearnerExists(learnerId)

    const note = await this.notesRepository.findOne({
      where: { id: noteId, learnerId },
    })

    if (!note) {
      throw new NotFoundException('Note not found')
    }

    if (note.attachments?.length) {
      await this.uploadService.deleteFiles(note.attachments.map(attachment => attachment.key))
    }

    await this.notesRepository.delete(note.id)
  }

  private validateAttachments(attachments: NoteAttachmentDto[]): NoteAttachment[] {
    if (!attachments.length) {
      return []
    }

    return attachments.map(rawAttachment => {
      const key = rawAttachment.key?.trim()
      const name = rawAttachment.name?.trim()
      const contentType = rawAttachment.contentType?.trim()
      const size = Number(rawAttachment.size)
      const url = rawAttachment.url?.trim()

      if (!key || !name || !contentType || !url) {
        throw new BadRequestException('Attachment metadata is incomplete')
      }

      if (!this.allowedMimeTypes.has(contentType)) {
        throw new BadRequestException(`Attachment type ${contentType} is not supported`)
      }

      if (Number.isNaN(size) || size <= 0 || size > MAX_ATTACHMENT_SIZE) {
        throw new BadRequestException(`Attachment ${name} exceeds the permitted size limit`)
      }

      return {
        key,
        name,
        contentType,
        size,
        url,
      }
    })
  }

  private async ensureLearnerExists(learnerId: string): Promise<User> {
    const learner = await this.usersRepository.findOne({ where: { id: learnerId } })
    if (!learner || learner.role !== UserRole.LEARNER) {
      throw new NotFoundException('Learner not found')
    }
    return learner
  }

  private async ensureAdminUser(userId: string): Promise<User> {
    const admin = await this.usersRepository.findOne({ where: { id: userId } })
    if (!admin) {
      throw new ForbiddenException('User is not authorized to manage learner notes')
    }
    if (![UserRole.ADMIN].includes(admin.role)) {
      throw new ForbiddenException('User is not authorized to manage learner notes')
    }
    return admin
  }

  private mapNote(note: Note) {
    return {
      id: note.id,
      learnerId: note.learnerId,
      createdById: note.createdById ?? null,
      createdByName: note.createdBy?.name ?? null,
      noteDescription: note.noteDescription,
      attachments: note.attachments ?? [],
      createdAt: note.createdAt instanceof Date ? note.createdAt.toISOString() : note.createdAt,
      updatedAt: note.updatedAt instanceof Date ? note.updatedAt.toISOString() : note.updatedAt,
    }
  }
}
