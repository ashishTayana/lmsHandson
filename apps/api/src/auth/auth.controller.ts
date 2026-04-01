import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  UseGuards,
  Request,
  Res,
  Param,
  Query,
  Headers,
  UnauthorizedException,
  ParseUUIDPipe,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBody,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from "@nestjs/swagger";
import { AuthGuard } from "@nestjs/passport";
import type { Response } from "express";
import { AuthService } from "./auth.service";
import {
  LoginDto,
  RegisterDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  UpdateLearnerProfileDto,
  InviteLearnerDto,
  AcceptInvitationDto,
  AdminInviteLearnerDto,
} from "@orion/types/dto";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { UserRole } from "@orion/types";
import { randomUUID } from "crypto";

@ApiTags("Authentication")
@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private getCookieOptions(maxAge?: number) {
    const sameSiteEnv = (process.env.AUTH_COOKIE_SAMESITE || "").toLowerCase();
    const secureEnv = (process.env.AUTH_COOKIE_SECURE || "").toLowerCase();
    const domain = process.env.AUTH_COOKIE_DOMAIN;

    const sameSite =
      sameSiteEnv === "none" ||
      sameSiteEnv === "strict" ||
      sameSiteEnv === "lax"
        ? (sameSiteEnv as "none" | "strict" | "lax")
        : "lax";

    const secure =
      secureEnv === "true"
        ? true
        : secureEnv === "false"
          ? false
          : process.env.NODE_ENV === "production";

    return {
      httpOnly: true,
      // secure,
      maxAge,
      path: "/",
    };
  }

  @Post("login")
  @ApiOperation({
    summary:
      "Learner authentication step 1: Email/password verification and OTP generation",
  })
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        email: { type: "string", format: "email" },
        password: { type: "string", minLength: 6 },
      },
      required: ["email", "password"],
    },
  })
  @ApiResponse({
    status: 200,
    description: "OTP sent to email address",
    schema: {
      type: "object",
      properties: {
        email: { type: "string" },
        otpSent: { type: "boolean" },
      },
    },
  })
  @ApiResponse({ status: 401, description: "Invalid email or password" })
  async login(@Body() loginDto: { email: string; password: string }) {
    return await this.authService.initiateLogin(
      loginDto.email,
      loginDto.password
    );
  }

  @Post("register")
  @ApiOperation({ summary: "Create learner account" })
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        email: { type: "string", format: "email" },
        password: { type: "string", minLength: 6 },
        name: { type: "string", minLength: 2 },
      },
      required: ["email", "password", "name"],
    },
  })
  @ApiResponse({ status: 201, description: "Registration successful" })
  @ApiResponse({ status: 400, description: "Bad request" })
  async register(
    @Body() createUserDto: { email: string; password: string; name: string }
  ) {
    return await this.authService.register(createUserDto as RegisterDto);
  }

  @Post("invitations")
  @ApiOperation({ summary: "Create learner invitation from CRM" })
  @ApiBody({ type: InviteLearnerDto })
  @ApiResponse({
    status: 201,
    description: "Invitation created and email sent",
  })
  async inviteLearner(
    @Body() inviteDto: InviteLearnerDto,
    @Headers("x-api-key") apiKey?: string
  ) {
    const expectedKey = process.env.CRM_INVITE_API_KEY;
    if (expectedKey && apiKey !== expectedKey) {
      throw new UnauthorizedException("Invalid CRM API key");
    }
    return this.authService.inviteLearnerFromCrm(inviteDto);
  }

  @Post("admin/invitations")
  @UseGuards(AuthGuard("jwt"), RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Invite a learner from the admin dashboard" })
  @ApiBody({ type: AdminInviteLearnerDto })
  @ApiResponse({
    status: 201,
    description: "Invitation created and email sent",
  })
  async inviteLearnerFromAdmin(@Body() payload: AdminInviteLearnerDto) {
    const invite: InviteLearnerDto = {
      learnerId: randomUUID(),
      email: payload.email.trim().toLowerCase(),
      name: payload.name.trim(),
      phone: payload.phone?.trim() || null,
    } as InviteLearnerDto;

    return this.authService.inviteLearnerFromCrm(invite);
  }

  @Post("admin/invitations/:learnerId/resend")
  @UseGuards(AuthGuard("jwt"), RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Resend learner invitation email" })
  @ApiParam({
    name: "learnerId",
    description: "Learner identifier for the invitation",
  })
  @ApiResponse({ status: 201, description: "Invitation resent successfully" })
  async resendLearnerInvitation(
    @Param("learnerId", new ParseUUIDPipe({ version: "4" })) learnerId: string
  ) {
    return this.authService.resendLearnerInvitation(learnerId);
  }

  @Get("invitations/:token")
  @ApiOperation({ summary: "Validate learner invitation token" })
  @ApiParam({ name: "token", description: "Invitation token from email link" })
  @ApiQuery({
    name: "learnerId",
    required: false,
    description: "Learner ID provided in invitation link",
  })
  @ApiResponse({ status: 200, description: "Invitation is valid" })
  @ApiResponse({ status: 404, description: "Invitation not found" })
  async validateInvitation(
    @Param("token") token: string,
    @Query("learnerId") learnerId?: string
  ) {
    return this.authService.validateInvitation({ token, learnerId });
  }

  @Post("invitations/accept")
  @ApiOperation({ summary: "Accept learner invitation and set password" })
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        token: { type: "string" },
        password: { type: "string", minLength: 8 },
      },
      required: ["token", "password"],
    },
  })
  @ApiResponse({
    status: 200,
    description: "Invitation accepted and user authenticated",
  })
  async acceptInvitation(
    @Body() acceptDto: AcceptInvitationDto,
    @Res({ passthrough: true }) res: Response
  ) {
    const authResult = await this.authService.acceptInvitation(acceptDto);

    res.cookie(
      "orion-auth-token",
      authResult.access_token,
      this.getCookieOptions(24 * 60 * 60 * 1000)
    );

    return authResult.user;
  }

  @Post("verify-otp")
  @ApiOperation({
    summary:
      "Learner authentication step 2: OTP verification and JWT generation",
  })
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        email: { type: "string", format: "email" },
        otp: {
          type: "string",
          pattern: "^[0-9]{6}$",
          description: "6-digit numeric OTP",
        },
      },
      required: ["email", "otp"],
    },
  })
  @ApiResponse({
    status: 200,
    description: "OTP verified, JWT set in HttpOnly cookie",
  })
  @ApiResponse({ status: 400, description: "Invalid or expired OTP" })
  async verifyOTP(
    @Body() verifyDto: { email: string; otp: string },
    @Res({ passthrough: true }) res: Response
  ) {
    const authResult = await this.authService.verifyOTP(
      verifyDto.email,
      verifyDto.otp
    );

    // Set JWT as HttpOnly cookie for security (5 days)
    res.cookie("orion-auth-token", authResult.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 5 * 24 * 60 * 60 * 1000, // 5 days
      path: "/",
    });

    // Return full user DTO
    return authResult.user;
  }

  @Post("resend-otp")
  @ApiOperation({ summary: "Regenerate OTP for authentication" })
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        email: { type: "string", format: "email" },
      },
      required: ["email"],
    },
  })
  @ApiResponse({
    status: 200,
    description: "New OTP sent to email address",
    schema: {
      type: "object",
      properties: {
        otpSent: { type: "boolean" },
      },
    },
  })
  @ApiResponse({ status: 400, description: "User not found" })
  async resendOTP(@Body() resendDto: { email: string }) {
    return await this.authService.resendOTP(resendDto.email);
  }

  @UseGuards(AuthGuard("jwt"))
  @Get("me")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get current user info" })
  @ApiResponse({ status: 200, description: "Current user information" })
  @ApiResponse({
    status: 401,
    description: "Unauthorized - check JWT token from cookie",
  })
  async getCurrentUser(@Request() req) {
    return this.authService.getCurrentUser(req.user.sub || req.user.userId);
  }

  @UseGuards(AuthGuard("jwt"))
  @Patch("profile")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Update current user profile information" })
  @ApiBody({ type: UpdateLearnerProfileDto })
  @ApiResponse({ status: 200, description: "Profile updated successfully" })
  @ApiResponse({ status: 400, description: "Bad request - validation failed" })
  @ApiResponse({
    status: 401,
    description: "Unauthorized - check JWT token from cookie",
  })
  async updateProfile(
    @Request() req,
    @Body() updateUserDto: UpdateLearnerProfileDto
  ) {
    return this.authService.updateUserProfile(
      req.user.sub || req.user.userId,
      updateUserDto
    );
  }

  @UseGuards(AuthGuard("jwt"))
  @Post("logout")
  @ApiBearerAuth()
  @ApiOperation({ summary: "User logout - clear HttpOnly cookie" })
  @ApiResponse({ status: 200, description: "Logout successful" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async logout(@Request() req, @Res({ passthrough: true }) res: Response) {
    // Clear the HttpOnly cookie to log user out
    res.clearCookie("orion-auth-token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });

    return {
      message: "Logout successful",
      timestamp: new Date().toISOString(),
    };
  }

  @Post("forgot-password")
  @ApiOperation({ summary: "Send password reset email to user" })
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        email: { type: "string", format: "email" },
      },
      required: ["email"],
    },
  })
  @ApiResponse({
    status: 200,
    description: "Password reset email sent (if email exists)",
    schema: {
      type: "object",
      properties: {
        message: { type: "string" },
      },
    },
  })
  async forgotPassword(@Body() forgotPasswordDto: ForgotPasswordDto) {
    await this.authService.forgotPassword(forgotPasswordDto.email);
    return {
      message:
        "If an account with that email exists, a password reset link has been sent.",
    };
  }

  @Post("reset-password")
  @ApiOperation({ summary: "Reset user password using JWT token" })
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        token: { type: "string", description: "Password reset JWT token" },
        password: { type: "string", minLength: 8 },
      },
      required: ["token", "password"],
    },
  })
  @ApiResponse({
    status: 200,
    description: "Password reset successful",
    schema: {
      type: "object",
      properties: {
        message: { type: "string" },
      },
    },
  })
  @ApiResponse({ status: 400, description: "Invalid or expired token" })
  async resetPassword(@Body() resetPasswordDto: ResetPasswordDto) {
    await this.authService.resetPassword(
      resetPasswordDto.token,
      resetPasswordDto.password
    );
    return {
      message:
        "Password has been successfully reset. You can now login with your new password.",
    };
  }

  @Post("microsoft/callback")
  @UseGuards(AuthGuard("jwt-microsoft"))
  @ApiOperation({
    summary: "Azure SSO token validation for admin/trainer authentication",
  })
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        access_token: {
          type: "string",
          description: "Azure access token from MSAL",
        },
        id_token: {
          type: "string",
          description: "Azure ID token from MSAL (optional)",
        },
      },
      required: ["access_token"],
    },
  })
  @ApiResponse({
    status: 200,
    description: "Azure authentication successful, JWT set in HttpOnly cookie",
  })
  @ApiResponse({
    status: 401,
    description: "Invalid Azure token or validation failed",
    schema: {
      type: "object",
      properties: {
        error: { type: "string" },
        reason: { type: "string" },
      },
    },
  })
  async microsoftCallback(
    @Request() req,
    @Res({ passthrough: true }) res: Response
  ) {
    // User is already validated by JwtMicrosoftStrategy at this point
    const authResult = await this.authService.createMicrosoftSession({
      email: req.user.email,
      name: req.user.name,
      azureOid: req.user.azureId || req.user.id,
    });

    // Set JWT as HttpOnly cookie for security (5 days)
    res.cookie("orion-auth-token", authResult.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 5 * 24 * 60 * 60 * 1000, // 5 days
      path: "/",
    });

    // Return structured response
    return {
      user: authResult.user,
      message: "Microsoft authentication successful",
    };
  }
}
