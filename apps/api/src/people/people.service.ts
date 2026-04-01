import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { User, UserRole } from '@orion/db'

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

export interface SearchPeopleOptions {
  search?: string
  status?: PersonStatus
  page: number
  limit: number
}

export interface PeopleSearchResult {
  data: PersonDto[]
  total: number
  page: number
  limit: number
  totalPages: number
}

@Injectable()
export class PeopleService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async searchPeople(options: SearchPeopleOptions): Promise<PeopleSearchResult> {
    const { search, status, page, limit } = options

    const query = this.userRepository.createQueryBuilder('user')
      .select(['user.id', 'user.name', 'user.email'])
      .where('user.role = :role', { role: UserRole.LEARNER })
      .andWhere('user.isActive = :active', { active: true })

    if (search) {
      query.andWhere(
        '(user.name ILIKE :search OR user.email ILIKE :search)',
        { search: `%${search}%` }
      )
    }

    // Note: Since we don't have a separate people table, we'll simulate status
    // For this implementation, we'll consider all learners as CANDIDATE_FREE
    // In a real implementation, you'd have a people table with actual status

    const total = await query.getCount()

    const users = await query
      .orderBy('user.name', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany()

    const people: PersonDto[] = users.map(user => ({
      id: user.id,
      name: user.name,
      email: user.email,
      status: PersonStatus.CANDIDATE_FREE // Simulated status
    }))

    // Filter by status if requested
    const filteredPeople = status 
      ? people.filter(person => person.status === status)
      : people

    return {
      data: filteredPeople,
      total: filteredPeople.length,
      page,
      limit,
      totalPages: Math.ceil(filteredPeople.length / limit)
    }
  }
}