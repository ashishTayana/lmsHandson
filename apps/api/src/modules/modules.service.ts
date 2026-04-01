import { Injectable, NotFoundException, ConflictException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, QueryFailedError } from 'typeorm'
import { Module } from '@orion/db'
import { CreateModuleDto, UpdateModuleDto } from '@orion/types/dto'

@Injectable()
export class ModulesService {
  constructor(
    @InjectRepository(Module)
    private readonly moduleRepository: Repository<Module>,
  ) {}

  async create(createModuleDto: CreateModuleDto): Promise<Module> {
    const module = this.moduleRepository.create(createModuleDto)
    
    try {
      return await this.moduleRepository.save(module) as unknown as Module
    } catch (error) {
      if (error instanceof QueryFailedError) {
        throw new ConflictException('Failed to create module')
      }
      throw error
    }
  }

  async findAll(): Promise<Module[]> {
    return await this.moduleRepository.find({
      relations: ['course', 'lessons'],
      order: { orderIndex: 'ASC' }
    })
  }

  async findByCourse(courseId: string): Promise<Module[]> {
    return await this.moduleRepository.find({
      where: { courseId },
      relations: ['lessons'],
      order: { orderIndex: 'ASC' }
    })
  }

  async findOne(id: string): Promise<Module> {
    const module = await this.moduleRepository.findOne({
      where: { id },
      relations: ['course', 'lessons']
    })
    
    if (!module) {
      throw new NotFoundException(`Module with ID "${id}" not found`)
    }
    
    return module
  }

  async update(id: string, updateModuleDto: UpdateModuleDto): Promise<Module> {
    await this.moduleRepository.update(id, updateModuleDto)
    return this.findOne(id)
  }

  async remove(id: string): Promise<void> {
    const result = await this.moduleRepository.delete(id)
    if (result.affected === 0) {
      throw new NotFoundException(`Module with ID "${id}" not found`)
    }
  }
}