import { Injectable, NotFoundException, ConflictException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, QueryFailedError } from 'typeorm'
import { Lesson } from '@orion/db'
import { CreateLessonDto, UpdateLessonDto } from '@orion/types/dto'

@Injectable()
export class LessonsService {
  constructor(
    @InjectRepository(Lesson)
    private readonly lessonRepository: Repository<Lesson>,
  ) {}

  async create(createLessonDto: CreateLessonDto): Promise<Lesson> {
    const lesson = this.lessonRepository.create(createLessonDto)
    
    try {
      return await this.lessonRepository.save(lesson) as unknown as Lesson
    } catch (error) {
      if (error instanceof QueryFailedError) {
        throw new ConflictException('Failed to create lesson')
      }
      throw error
    }
  }

  async findAll(): Promise<Lesson[]> {
    return await this.lessonRepository.find({
      relations: ['module'],
      order: { orderIndex: 'ASC' }
    })
  }

  async findByModule(moduleId: string): Promise<Lesson[]> {
    return await this.lessonRepository.find({
      where: { moduleId },
      order: { orderIndex: 'ASC' }
    })
  }

  async findOne(id: string): Promise<Lesson> {
    const lesson = await this.lessonRepository.findOne({
      where: { id },
      relations: ['module']
    })
    
    if (!lesson) {
      throw new NotFoundException(`Lesson with ID "${id}" not found`)
    }
    
    return lesson
  }

  async update(id: string, updateLessonDto: UpdateLessonDto): Promise<Lesson> {
    await this.lessonRepository.update(id, updateLessonDto)
    return this.findOne(id)
  }

  async remove(id: string): Promise<void> {
    const result = await this.lessonRepository.delete(id)
    if (result.affected === 0) {
      throw new NotFoundException(`Lesson with ID "${id}" not found`)
    }
  }

  async updateOrder(lessonId: string, newOrder: number): Promise<Lesson> {
    const lesson = await this.findOne(lessonId)
    
    // Update order of other lessons in the same module
    await this.lessonRepository
      .createQueryBuilder()
      .update(Lesson)
      .set({ orderIndex: () => '"orderIndex" + 1' })
      .where('moduleId = :moduleId AND "orderIndex" >= :newOrder AND id != :lessonId', {
        moduleId: lesson.moduleId,
        newOrder,
        lessonId
      })
      .execute()

    return this.update(lessonId, { orderIndex: newOrder })
  }
}