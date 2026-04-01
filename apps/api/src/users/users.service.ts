import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
  Logger,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, EntityManager, EntityTarget } from "typeorm";
import {
  User,
  Enrollment,
  EnrollmentStatus,
  UserGender,
  UserJoinedBy,
  UserJoiningStatus,
  Attempt,
  Certificate,
  MaterialProgress,
  Progress,
  QuizSession,
  Note,
} from "@orion/db";
import {
  CreateUserDto,
  UpdateUserDto,
  UpdateRoleDto,
  UpdateLearnerProfileDto,
  InviteLearnerDto,
} from "@orion/types/dto";
import { UserRole } from "@orion/types";
import { UserListResponseDto } from "@orion/types/user";

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Enrollment)
    private readonly enrollmentRepository: Repository<Enrollment>
  ) {}

  async create(createUserDto: CreateUserDto): Promise<User> {
    const normalizedEmail = createUserDto.email.trim().toLowerCase();
    const user = this.userRepository.create({
      ...createUserDto,
      email: normalizedEmail,
      name: createUserDto.name.trim(),
    });
    return (await this.userRepository.save(user)) as unknown as User;
  }

  async findAll(): Promise<User[]> {
    return await this.userRepository.find({
      select: ["id", "email", "name", "role", "createdAt", "updatedAt"],
    });
  }

  /**
   * Get all users with optional role filtering for admin management
   */
  async findAllUsers(roleFilter?: UserRole): Promise<UserListResponseDto[]> {
    const query = this.userRepository
      .createQueryBuilder("user")
      .select([
        "user.id",
        "user.email",
        "user.name",
        "user.role",
        "user.isActive",
        "user.phone",
        "user.joinedBy",
        "user.joiningStatus",
        "user.createdAt",
        "user.updatedAt",
      ]);

    if (roleFilter) {
      query.where("user.role = :role", { role: roleFilter });
    }

    const users = await query.orderBy("user.createdAt", "DESC").getMany();
    return users as UserListResponseDto[];
  }

  async getLearnerOverview(id: string) {
    const learner = await this.userRepository.findOne({
      where: { id },
      select: [
        "id",
        "email",
        "name",
        "phone",
        "avatarUrl",
        "createdAt",
        "role",
        "joinedBy",
        "joiningStatus",
      ],
    });

    if (!learner || learner.role !== UserRole.LEARNER) {
      throw new NotFoundException("Learner not found");
    }

    const enrollments = await this.enrollmentRepository
      .createQueryBuilder("enrollment")
      .leftJoinAndSelect("enrollment.course", "course")
      .leftJoinAndSelect("enrollment.batch", "batch")
      .where("enrollment.userId = :userId", { userId: id })
      .andWhere("enrollment.status IN (:...statuses)", {
        statuses: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED],
      })
      .orderBy("enrollment.createdAt", "DESC")
      .getMany();

    const enrollmentKeys = new Set<string>();
    const coursesCompleted = enrollments.filter((enrollment) => {
      const progress = Number(enrollment.progress) || 0;
      return (
        enrollment.status === EnrollmentStatus.COMPLETED || progress >= 100
      );
    }).length;

    const inProgressCourses = enrollments.filter((enrollment) => {
      const progress = Number(enrollment.progress) || 0;
      return (
        enrollment.status === EnrollmentStatus.ACTIVE &&
        progress > 0 &&
        progress < 100
      );
    }).length;

    const batches = enrollments.map((enrollment) => {
      const batchKey = enrollment.batchId ?? `course-${enrollment.courseId}`;
      enrollmentKeys.add(batchKey);

      const progressPct = Number(enrollment.progress) || 0;

      return {
        id: enrollment.batch?.id ?? `course-${enrollment.courseId}`,
        name: enrollment.batch?.name ?? enrollment.course.title,
        courseId: enrollment.courseId,
        courseTitle: enrollment.course.title,
        progress: progressPct,
        status: enrollment.status,
        startDate: enrollment.batch?.startDate ?? null,
        endDate: enrollment.batch?.endDate ?? null,
      };
    });

    return {
      learner: {
        id: learner.id,
        name: learner.name,
        email: learner.email,
        phone: learner.phone ?? null,
        avatarUrl: learner.avatarUrl ?? null,
        createdAt: learner.createdAt,
        joinedBy: learner.joinedBy,
        joiningStatus: learner.joiningStatus ?? null,
      },
      summary: {
        totalBatches: enrollmentKeys.size,
        coursesCompleted,
        inProgressCourses,
      },
      batches,
    };
  }

  async findOne(id: string): Promise<User> {
    const user = await this.userRepository.findOne({
      where: { id },
      select: [
        "id",
        "email",
        "name",
        "role",
        "isActive",
        "createdAt",
        "updatedAt",
        "phone",
        "avatarUrl",
        "address",
        "city",
        "postalCode",
        "country",
        "state",
        "dateOfBirth",
        "gender",
        "educationDetail",
        "socialLinks",
        "joinedBy",
        "joiningStatus",
      ],
    });
    
    if (!user) {
      throw new NotFoundException(`User with ID "${id}" not found`);
    }
    
    return user;
  }

  async findByEmail(email: string): Promise<User | null> {
    if (!email) {
      return null;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      return null;
    }

    return await this.userRepository.findOne({
      where: { email: normalizedEmail },
    });
  }

  async update(id: string, updateUserDto: UpdateUserDto): Promise<User> {
    await this.userRepository.update(id, updateUserDto);
    return this.findOne(id);
  }

  async createInvitedLearner(
    inviteDto: InviteLearnerDto,
    token: string,
    tokenExpiresAt: Date
  ): Promise<User> {
    const learnerId = inviteDto.learnerId.trim();
    const normalizedEmail = inviteDto.email.trim().toLowerCase();

    const existingById = await this.userRepository.findOne({
      where: { id: learnerId },
    });
    if (existingById) {
      throw new ConflictException("User has already being invited to Orion.");
    }

    const existingByEmail = await this.userRepository.findOne({
      where: { email: normalizedEmail },
    });
    if (existingByEmail) {
      throw new ConflictException("User has already being invited to Orion.");
    }

    const normalizeString = (value?: string | null) => {
      if (value === undefined || value === null) return null;
      const trimmed = value.trim();
      return trimmed.length > 0 ? trimmed : null;
    };

    const socialLinks = (() => {
      if (!inviteDto.socialLinks || inviteDto.socialLinks.length === 0) {
        return null;
      }
      const seen = new Set<string>();
      const results: { social: string; value: string }[] = [];
      for (const link of inviteDto.socialLinks) {
        const platform = link.social.trim();
        if (!platform) {
          continue;
        }
        const key = platform.toLowerCase();
        if (seen.has(key)) {
          throw new BadRequestException(
            `Duplicate social platform: ${platform}`
          );
        }
        seen.add(key);
        results.push({ social: platform, value: link.value });
      }
      return results.length ? results : null;
    })();

    const educationDetail = (() => {
      if (!inviteDto.educationDetail) {
        return null;
      }
      const { institution, degree, fieldOfStudy, graduationYear } =
        inviteDto.educationDetail;
      const values = [institution, degree, fieldOfStudy, graduationYear];
      const hasValue = values.some((value) => {
        if (value === undefined || value === null) return false;
        if (typeof value !== "string") return false;
        return value.trim().length > 0;
      });
      if (!hasValue) {
        return null;
      }
      return {
        institution: normalizeString(institution ?? null),
        degree: normalizeString(degree ?? null),
        fieldOfStudy: normalizeString(fieldOfStudy ?? null),
        graduationYear: normalizeString(graduationYear ?? null),
      };
    })();

    const user = this.userRepository.create({
      id: learnerId,
      email: normalizedEmail,
      name: inviteDto.name.trim(),
      phone: normalizeString(inviteDto.phone ?? null),
      address: normalizeString(inviteDto.address ?? null),
      city: normalizeString(inviteDto.city ?? null),
      postalCode: normalizeString(inviteDto.postalCode ?? null),
      country: normalizeString(inviteDto.country ?? null),
      state: normalizeString(inviteDto.state ?? null),
      timezone: normalizeString(inviteDto.timezone ?? null) ?? undefined,
      avatarUrl: normalizeString(inviteDto.avatarUrl ?? null),
      dateOfBirth: inviteDto.dateOfBirth
        ? new Date(inviteDto.dateOfBirth)
        : null,
      gender: inviteDto.gender
        ? (inviteDto.gender as unknown as UserGender)
        : null,
      educationDetail,
      socialLinks,
      role: UserRole.LEARNER,
      joinedBy: UserJoinedBy.INVITATION,
      joiningStatus: UserJoiningStatus.INVITATION_SENT,
      invitationToken: token,
      invitationTokenExpiresAt: tokenExpiresAt,
      isActive: true,
    });

    return await this.userRepository.save(user);
  }

  async updateLearnerProfile(
    id: string,
    payload: UpdateLearnerProfileDto
  ): Promise<User> {
    const user = await this.userRepository.findOne({ where: { id } });

    if (!user) {
      throw new NotFoundException(`User with ID "${id}" not found`);
    }

    const normalizeString = (value?: string | null) => {
      if (value === undefined || value === null) return null;
      const trimmed = value.trim();
      return trimmed.length > 0 ? trimmed : null;
    };

    const socialLinks =
      payload.socialLinks === undefined
      ? undefined
      : payload.socialLinks === null
        ? null
        : Array.isArray(payload.socialLinks) && payload.socialLinks.length
          ? (() => {
                const seen = new Set<string>();
                const results = [] as { social: string; value: string }[];
          for (const link of payload.socialLinks!) {
                  const key = link.social.toLowerCase();
            if (seen.has(key)) {
                    throw new BadRequestException(
                      `Duplicate social platform: ${link.social}`
                    );
            }
                  seen.add(key);
                  results.push({ social: link.social, value: link.value });
          }
                return results;
        })()
            : null;

    const educationDetail =
      payload.educationDetail === undefined
      ? undefined
      : payload.educationDetail === null
        ? null
        : (() => {
              const { institution, degree, fieldOfStudy, graduationYear } =
                payload.educationDetail as Record<
                  string,
                  string | null | undefined
                >;
            const isValueEmpty = (value?: string | null) => {
                if (value === undefined || value === null) return true;
                if (typeof value !== "string") return true;
                return value.trim().length === 0;
              };

              if (
                [institution, degree, fieldOfStudy, graduationYear].every(
                  isValueEmpty
                )
              ) {
                return null;
            }

            return {
                institution: normalizeString(
                  typeof institution === "string" ? institution : undefined
                ),
                degree: normalizeString(
                  typeof degree === "string" ? degree : undefined
                ),
                fieldOfStudy: normalizeString(
                  typeof fieldOfStudy === "string" ? fieldOfStudy : undefined
                ),
                graduationYear: normalizeString(
                  typeof graduationYear === "string"
                    ? graduationYear
                    : undefined
                ),
              };
            })();

    const derivedName = (() => {
      const explicit = normalizeString(payload.name);
      if (explicit) return explicit;

      const parts = [payload.firstName, payload.lastName]
        .map((part) => normalizeString(part ?? undefined))
        .filter((value): value is string => !!value);

      if (parts.length) {
        return parts.join(" ");
      }

      return normalizeString(user.name);
    })();

    if (!derivedName) {
      throw new BadRequestException("name is required");
    }

    const updatePayload: Record<string, any> = {
      name: derivedName,
    };

    const applyNullable = (key: keyof User, value?: string | null) => {
      if (value === undefined) return;
      updatePayload[key] =
        value === null ? null : (normalizeString(value) ?? null);
    };

    applyNullable("phone", payload.phone);
    applyNullable("address", payload.address);
    applyNullable("city", payload.city);
    applyNullable("postalCode", payload.postalCode);
    applyNullable("country", payload.country);
    applyNullable("state", payload.state);
    applyNullable("firstName", payload.firstName);
    applyNullable("lastName", payload.lastName);
    applyNullable("timezone", payload.timezone);

    if (payload.avatarUrl !== undefined) {
      updatePayload.avatarUrl =
        payload.avatarUrl === null
          ? null
          : (normalizeString(payload.avatarUrl) ?? null);
    }

    if (payload.gender !== undefined) {
      updatePayload.gender =
        payload.gender === null || payload.gender === undefined
        ? null
          : (payload.gender as unknown as UserGender);
    }

    if (educationDetail !== undefined) {
      updatePayload.educationDetail = educationDetail;
    }

    if (socialLinks !== undefined) {
      updatePayload.socialLinks = socialLinks;
    }

    if (payload.dateOfBirth !== undefined) {
      if (payload.dateOfBirth === null) {
        updatePayload.dateOfBirth = null;
      } else {
        const dob = new Date(payload.dateOfBirth);
        if (Number.isNaN(dob.getTime())) {
          throw new BadRequestException("Invalid date_of_birth");
        }
        updatePayload.dateOfBirth = dob;
      }
    }

    await this.userRepository.update(id, updatePayload);
    return this.findOne(id);
  }

  async remove(id: string): Promise<void> {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with ID "${id}" not found`);
    }

    await this.userRepository.manager.transaction(async (entityManager) => {
      await this.safeDelete(entityManager, Note, { learnerId: id });
      await this.safeUpdateNoteAuthor(entityManager, id);
      await this.safeDelete(entityManager, MaterialProgress, { userId: id });
      await this.safeDelete(entityManager, Progress, { userId: id });
      await this.safeDelete(entityManager, Attempt, { userId: id });
      await this.safeDelete(entityManager, QuizSession, { userId: id });
      await this.safeDelete(entityManager, Certificate, { userId: id });
      await this.safeDelete(entityManager, Enrollment, { userId: id });
      await entityManager.delete(User, { id });
    });
  }

  private async safeDelete(
    entityManager: EntityManager,
    entity: EntityTarget<any>,
    criteria: Record<string, any>
  ) {
    const metadata = entityManager.connection.getMetadata(entity);
    const tableName = metadata.tableName;
    if (!(await this.tableExists(entityManager, tableName))) {
      this.logger.warn(
        `Skipping delete for ${metadata.name} because table "${tableName}" does not exist`
      );
      return;
    }
    await entityManager.delete(entity, criteria);
  }

  private async safeUpdateNoteAuthor(
    entityManager: EntityManager,
    userId: string
  ) {
    const metadata = entityManager.connection.getMetadata(Note);
    if (!(await this.tableExists(entityManager, metadata.tableName))) {
      this.logger.warn(
        "Skipping note author update because note table does not exist"
      );
      return;
    }

    await entityManager
      .createQueryBuilder()
      .update(Note)
      .set({ createdById: null })
      .where("createdById = :id", { id: userId })
      .execute();
  }

  private async tableExists(entityManager: EntityManager, tableName: string) {
    const result = await entityManager.query(
      "SELECT to_regclass($1) AS exists",
      [tableName]
    );
    return Boolean(result?.[0]?.exists);
  }

  private getEntityName(entity: EntityTarget<any>): string {
    if (typeof entity === "function") {
      return entity.name;
    }
    if (typeof entity === "object" && "name" in entity) {
      return (entity as any).name ?? "UnknownEntity";
    }
    return "UnknownEntity";
  }

  /**
   * Update user's OTP and expiration for authentication
   */
  async updateOTP(id: string, otp: string, otpExpiresAt: Date): Promise<void> {
    await this.userRepository.update(id, { otp, otpExpiresAt });
  }

  /**
   * Clear user's OTP fields after successful verification
   */
  async clearOTP(id: string): Promise<void> {
    await this.userRepository.update(id, { otp: null, otpExpiresAt: null });
  }

  /**
   * Update user's password hash for password reset functionality
   */
  async updatePassword(id: string, hashedPassword: string): Promise<void> {
    await this.userRepository.update(id, { passwordHash: hashedPassword });
  }

  async completeInvitation(
    userId: string,
    hashedPassword: string
  ): Promise<User> {
    await this.userRepository.update(userId, {
      passwordHash: hashedPassword,
      joiningStatus: UserJoiningStatus.INVITATION_ACCEPTED,
      invitationToken: null,
      invitationTokenExpiresAt: null,
      joinedBy: UserJoinedBy.INVITATION,
      isActive: true,
    });

    const updated = await this.userRepository.findOne({
      where: { id: userId },
    });
    if (!updated) {
      throw new NotFoundException("User not found");
    }
    return updated;
  }

  async refreshInvitationToken(
    userId: string,
    token: string,
    expiresAt: Date
  ): Promise<User> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException("User not found");
    }

    await this.userRepository.update(userId, {
      invitationToken: token,
      invitationTokenExpiresAt: expiresAt,
      joiningStatus: UserJoiningStatus.INVITATION_SENT,
      joinedBy: UserJoinedBy.INVITATION,
      isActive: true,
    });

    return (await this.userRepository.findOne({ where: { id: userId } }))!;
  }

  async findByInvitationToken(
    token: string,
    learnerId?: string | null
  ): Promise<User | null> {
    const normalizedToken = token.trim();
    if (!normalizedToken) {
      return null;
    }

    const where: Record<string, any> = { invitationToken: normalizedToken };
    if (learnerId) {
      where.id = learnerId;
    }

    return await this.userRepository.findOne({ where });
  }

  /**
   * Find or create user from Azure SSO data
   */
  async findOrCreateFromAzure(azureData: {
    email: string;
    name: string;
    azureOid: string;
  }): Promise<User> {
    // Try to find existing user by email
    let user = await this.findByEmail(azureData.email);
    
    if (user) {
      // Update existing user's name if needed
      if (user.name !== azureData.name) {
        await this.userRepository.update(user.id, { name: azureData.name });
        user = await this.userRepository.findOne({ where: { id: user.id } })!;
      }
      return user!;
    }
    // Create new user with ADMIN role for Azure SSO users
    const newUser = this.userRepository.create({
      email: azureData.email,
      name: azureData.name,
      role: UserRole.ADMIN, // Azure SSO users get admin privileges
      passwordHash: null, // No password for SSO users
      isActive: true,
    });
    
    return (await this.userRepository.save(newUser)) as unknown as User;
  }

  /**
   * Get total number of students (learners) for academy stats
   */
  async getTotalStudents(): Promise<number> {
    return await this.userRepository.count({
      where: { 
        role: UserRole.LEARNER,
        isActive: true,
      },
    });
  }

  /**
   * Get total number of instructors for academy stats
   */
  async getTotalInstructors(): Promise<number> {
    return await this.userRepository.count({
      where: { 
        role: UserRole.INSTRUCTOR,
        isActive: true,
      },
    });
  }

  /**
   * Update user role with security protection against self-modification
   */
  async updateUserRole(
    id: string,
    updateRoleDto: UpdateRoleDto,
    requestingUserId: string
  ): Promise<User> {
    // Security check: Prevent self-modification
    if (id === requestingUserId) {
      throw new ForbiddenException("You cannot modify your own role");
    }

    // Check if user exists
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with ID "${id}" not found`);
    }

    // Update the role
    await this.userRepository.update(id, { role: updateRoleDto.role });
    return this.findOne(id);
  }

  /**
   * Deactivate user with security protection against self-modification
   */
  async deactivateUser(id: string, requestingUserId: string): Promise<void> {
    // Security check: Prevent self-deactivation
    if (id === requestingUserId) {
      throw new ForbiddenException("You cannot deactivate your own account");
    }

    // Check if user exists
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with ID "${id}" not found`);
    }

    // Check if already deactivated
    if (!user.isActive) {
      throw new BadRequestException("User is already deactivated");
    }

    // Deactivate the user
    await this.userRepository.update(id, { isActive: false });
  }

  /**
   * Activate user
   */
  async activateUser(id: string): Promise<void> {
    // Check if user exists
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with ID "${id}" not found`);
    }

    // Check if already active
    if (user.isActive) {
      throw new BadRequestException("User is already active");
    }

    // Activate the user
    await this.userRepository.update(id, { isActive: true });
  }
}
