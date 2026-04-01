import {
  Injectable,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
  GoneException,
  Logger,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { UsersService } from "../users/users.service";
import { EmailService } from "../mail/mail.service";
import {
  RegisterDto,
  UpdateLearnerProfileDto,
  InviteLearnerDto,
  AcceptInvitationDto,
  ValidateInvitationDto,
} from "@orion/types/dto";
import { UserRole } from "@orion/types";
import { User, UserJoinedBy, UserJoiningStatus } from "@orion/db";
import * as bcrypt from "bcryptjs";
import * as jwt from "jsonwebtoken";
import { randomUUID } from "crypto";

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService
  ) {}

  private readonly logger = new Logger(AuthService.name);

  async validateUser(email: string, password: string): Promise<any> {
    const user = await this.usersService.findByEmail(email);
    if (
      user &&
      user.passwordHash &&
      (await bcrypt.compare(password, user.passwordHash))
    ) {
      const { passwordHash, ...result } = user;
      return result;
    }
    return null;
  }

  async login(user: any) {
    const payload = { email: user.email, sub: user.id, role: user.role };
    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  }

  async register(createUserDto: RegisterDto) {
    const hashedPassword = await bcrypt.hash(createUserDto.password, 10);
    const user = await this.usersService.create({
      email: createUserDto.email,
      name: createUserDto.name,
      phone: createUserDto.phone,
      passwordHash: hashedPassword,
      role: UserRole.LEARNER, // Force learner role for registration
    });

    // Send welcome email (non-blocking)
    this.emailService
      .sendWelcomeEmail(user.email, user.name)
      .catch((err) => console.error("Failed to send welcome email:", err));

    return {
      message: "Registration successful",
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  }

  /**
   * DEPRECATED: Azure AD functionality removed due to schema normalization
   * azureOid and status fields no longer exist in the User entity
   * @deprecated - Use regular user creation instead
   */
  async upsertAzureUser(azureUserData: {
    azureOid: string;
    email: string;
    firstName: string;
    lastName: string;
  }): Promise<User> {
    throw new UnauthorizedException(
      "Azure AD user management is deprecated due to schema normalization. " +
        "Use regular user registration instead."
    );
  }

  async inviteLearnerFromCrm(inviteDto: InviteLearnerDto) {
    const token = randomUUID();
    const ttlHours = Number(process.env.LEARNER_INVITATION_TTL_HOURS || 168);
    const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);

    const invitedUser = await this.usersService.createInvitedLearner(
      inviteDto,
      token,
      expiresAt
    );

    const baseUrl = process.env.FRONTEND_URL || "http://localhost:5000";
    const invitationUrl = new URL("/invitation", baseUrl);
    invitationUrl.searchParams.set("token", token);
    invitationUrl.searchParams.set("learnerId", invitedUser.id);

    const emailSent = await this.emailService.sendLearnerInvitationEmail(
      invitedUser.email,
      invitedUser.name,
      invitationUrl.toString()
    );
    if (!emailSent) {
      throw new BadRequestException(
        "Invitation created but failed to send email. Please retry."
      );
    }

    return {
      message: "Invitation sent successfully.",
      learnerId: invitedUser.id,
      invitationExpiresAt: expiresAt.toISOString(),
    };
  }

  async resendLearnerInvitation(learnerId: string) {
    const learner = await this.usersService.findOne(learnerId);

    if (learner.role !== UserRole.LEARNER) {
      throw new BadRequestException("Only learners can receive invitations");
    }

    if (learner.joiningStatus === UserJoiningStatus.INVITATION_ACCEPTED) {
      throw new ConflictException(
        "Learner has already accepted the invitation"
      );
    }

    if (learner.joinedBy !== UserJoinedBy.INVITATION) {
      throw new BadRequestException(
        "Learner was not invited via the admin portal"
      );
    }

    const token = randomUUID();
    const ttlHours = Number(process.env.LEARNER_INVITATION_TTL_HOURS || 168);
    const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);

    await this.usersService.refreshInvitationToken(
      learner.id,
      token,
      expiresAt
    );

    const baseUrl = process.env.FRONTEND_URL || "http://localhost:5000";
    const invitationUrl = new URL("/invitation", baseUrl);
    invitationUrl.searchParams.set("token", token);
    invitationUrl.searchParams.set("learnerId", learner.id);

    const emailSent = await this.emailService.sendLearnerInvitationEmail(
      learner.email,
      learner.name,
      invitationUrl.toString()
    );
    if (!emailSent) {
      throw new BadRequestException(
        "Failed to send invitation email. Please try again."
      );
    }

    return {
      message: "Invitation resent successfully.",
      invitationExpiresAt: expiresAt.toISOString(),
    };
  }

  async validateInvitation(payload: ValidateInvitationDto) {
    const user = await this.usersService.findByInvitationToken(
      payload.token,
      payload.learnerId
    );
    if (!user) {
      if (payload.learnerId) {
        try {
          const invitee = await this.usersService.findOne(payload.learnerId);
          if (invitee.joiningStatus === UserJoiningStatus.INVITATION_ACCEPTED) {
            throw new ConflictException("Invitation already accepted");
          }
        } catch (error) {
          if (!(error instanceof NotFoundException)) {
            throw error;
          }
          // fall through to generic not found when learner does not exist
        }
      }
      throw new NotFoundException("Invitation not found");
    }

    if (user.joiningStatus === UserJoiningStatus.INVITATION_ACCEPTED) {
      throw new ConflictException("Invitation already accepted");
    }

    if (
      !user.invitationTokenExpiresAt ||
      user.invitationTokenExpiresAt.getTime() < Date.now()
    ) {
      throw new GoneException("Invitation link has expired");
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      joiningStatus: user.joiningStatus,
      expiresAt: user.invitationTokenExpiresAt,
    };
  }

  async acceptInvitation(dto: AcceptInvitationDto) {
    const user = await this.usersService.findByInvitationToken(dto.token);

    if (!user) {
      throw new NotFoundException("Invitation not found");
    }

    if (user.joiningStatus === UserJoiningStatus.INVITATION_ACCEPTED) {
      throw new ConflictException("Invitation already accepted");
    }

    if (
      !user.invitationTokenExpiresAt ||
      user.invitationTokenExpiresAt.getTime() < Date.now()
    ) {
      throw new GoneException("Invitation link has expired");
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);
    const updatedUser = await this.usersService.completeInvitation(
      user.id,
      hashedPassword
    );

    return this.login(updatedUser);
  }

  /**
   * Get current user information for session validation
   */
  async getCurrentUser(userId: string) {
    const user = await this.usersService.findOne(userId);

    if (!user) {
      throw new NotFoundException("User not found");
    }

    return this.mapUserProfile(user);
  }

  /**
   * Update current user profile information
   */
  async updateUserProfile(userId: string, updateData: UpdateLearnerProfileDto) {
    const user = await this.usersService.findOne(userId);

    if (!user) {
      throw new NotFoundException("User not found");
    }

    if (user.role !== UserRole.LEARNER) {
      throw new ForbiddenException("Only learners can update this profile");
    }

    const updated = await this.usersService.updateLearnerProfile(
      userId,
      updateData
    );
    return this.mapUserProfile(updated);
  }

  private mapUserProfile(user: any) {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      phone: user.phone ?? null,
      avatarUrl: user.avatarUrl ?? null,
      address: user.address ?? null,
      city: user.city ?? null,
      postalCode: user.postalCode ?? null,
      country: user.country ?? null,
      state: user.state ?? null,
      dateOfBirth: user.dateOfBirth
        ? new Date(user.dateOfBirth).toISOString().split("T")[0]
        : null,
      gender: user.gender ?? null,
      educationDetail: user.educationDetail ?? null,
      socialLinks: user.socialLinks ?? null,
      joinedBy: user.joinedBy,
      joiningStatus: user.joiningStatus ?? null,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  /**
   * Learner authentication step 1: Validate email/password and generate OTP
   */
  async initiateLogin(
    email: string,
    password: string
  ): Promise<{ email: string; otpSent: boolean }> {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.usersService.findByEmail(normalizedEmail);

    if (!user) {
      this.logger.warn(
        `Login failed: user not found for email=${normalizedEmail}`
      );
      throw new UnauthorizedException("Invalid email or password");
    }

    if (!user.passwordHash) {
      this.logger.warn(
        `Login failed: user has no password hash (email=${normalizedEmail}, joiningStatus=${user.joiningStatus}, joinedBy=${user.joinedBy})`
      );
      throw new UnauthorizedException("Invalid email or password");
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      this.logger.warn(
        `Login failed: incorrect password (email=${normalizedEmail})`
      );
      throw new UnauthorizedException("Invalid email or password");
    }

    // Only allow learners to use email/password flow
    if (user.role !== UserRole.LEARNER) {
      this.logger.warn(
        `Login blocked: non-learner attempted email/password login (email=${normalizedEmail}, role=${user.role})`
      );
      throw new UnauthorizedException(
        "Please use Microsoft SSO for admin/instructor access"
      );
    }

    // Generate 6-digit OTP
    const otp = this.generateOTP();
    const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes from now

    // Save OTP to user
    await this.usersService.updateOTP(user.id, otp, otpExpiresAt);

    // Send OTP email
    const emailSent = await this.emailService.sendOTPEmail(user.email, otp);

    if (!emailSent) {
      throw new BadRequestException(
        "Failed to send OTP email. Please try again."
      );
    }

    return {
      email: user.email,
      otpSent: true,
    };
  }

  /**
   * Learner authentication step 2: Verify OTP and issue JWT
   */
  async verifyOTP(
    email: string,
    otp: string
  ): Promise<{
    access_token: string;
    user: {
      id: string;
      email: string;
      name: string;
      role: UserRole;
    };
  }> {
    const user = await this.usersService.findByEmail(email);

    if (!user) {
      throw new BadRequestException("User not found");
    }

    if (!user.otp || !user.otpExpiresAt) {
      throw new BadRequestException("No OTP found. Please request a new one.");
    }

    if (user.otpExpiresAt < new Date()) {
      throw new BadRequestException(
        "OTP has expired. Please request a new one."
      );
    }

    if (user.otp !== otp) {
      throw new BadRequestException("Invalid OTP. Please check and try again.");
    }

    // Clear OTP fields
    await this.usersService.clearOTP(user.id);

    // Generate JWT token
    const payload = { email: user.email, sub: user.id, role: user.role };

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  }

  /**
   * Resend OTP for authentication
   */
  async resendOTP(email: string): Promise<{ otpSent: boolean }> {
    const user = await this.usersService.findByEmail(email);

    if (!user) {
      throw new BadRequestException("User not found");
    }

    // Generate new OTP
    const otp = this.generateOTP();
    const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes from now

    // Save OTP to user
    await this.usersService.updateOTP(user.id, otp, otpExpiresAt);

    // Send OTP email
    const emailSent = await this.emailService.sendOTPEmail(user.email, otp);

    if (!emailSent) {
      throw new BadRequestException(
        "Failed to send OTP email. Please try again."
      );
    }

    return {
      otpSent: true,
    };
  }

  /**
   * Generate secure 6-digit OTP
   */
  private generateOTP(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  /**
   * Create session for Microsoft-validated user from JWT strategy
   * This method is called after proper OIDC token validation in JwtMicrosoftStrategy
   */
  async createMicrosoftSession(validatedUser: {
    email: string;
    name: string;
    azureOid: string;
  }): Promise<{
    access_token: string;
    user: {
      id: string;
      email: string;
      name: string;
      role: UserRole;
    };
  }> {
    // Find or create user from Azure data
    const user = await this.usersService.findOrCreateFromAzure({
      email: validatedUser.email,
      name: validatedUser.name,
      azureOid: validatedUser.azureOid,
    });

    // Generate our internal JWT token for the validated user
    const payload = { email: user.email, sub: user.id, role: user.role };

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  }

  /**
   * Send password reset email with JWT token
   */
  async forgotPassword(email: string): Promise<void> {
    // Normalize email (lowercase and trim)
    const normalizedEmail = email.toLowerCase().trim();

    const user = await this.usersService.findByEmail(normalizedEmail);

    // Don't reveal if user exists or not - always return success
    if (!user) {
      return;
    }

    // Only allow learners to use password reset flow
    if (user.role !== UserRole.LEARNER) {
      return; // Staff should use Microsoft SSO
    }

    // Generate password reset token (15 minutes validity)
    const resetPayload = {
      sub: user.id,
      email: user.email,
      type: "password-reset",
    };
    const resetToken = jwt.sign(resetPayload, process.env.JWT_SECRET, {
      expiresIn: "15m",
    });

    // Send password reset email
    await this.emailService.sendPasswordResetEmail(
      user.email,
      user.name,
      resetToken
    );
  }

  /**
   * Reset user password using JWT token
   */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    try {
      // Verify JWT token
      const payload = jwt.verify(token, process.env.JWT_SECRET) as any;

      if (payload.type !== "password-reset") {
        throw new BadRequestException("Invalid token type");
      }

      const user = await this.usersService.findOne(payload.sub);

      if (!user) {
        throw new BadRequestException("User not found");
      }

      // Only allow learners to use password reset flow
      if (user.role !== UserRole.LEARNER) {
        throw new BadRequestException(
          "Staff must use Microsoft SSO for authentication"
        );
      }

      // Hash new password and update user
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await this.usersService.updatePassword(user.id, hashedPassword);

      // Send confirmation email
      await this.emailService.sendPasswordChangeConfirmationEmail(
        user.email,
        user.name
      );
    } catch (error: any) {
      if (error.name === "TokenExpiredError") {
        throw new BadRequestException(
          "Password reset token has expired. Please request a new one."
        );
      } else if (error.name === "JsonWebTokenError") {
        throw new BadRequestException("Invalid password reset token.");
      }
      throw error;
    }
  }
}
