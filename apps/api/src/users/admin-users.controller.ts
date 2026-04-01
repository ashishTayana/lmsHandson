import { Controller, Get, Patch, Param, Body, Query, UseGuards, ParseUUIDPipe, Request } from '@nestjs/common'
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger'
import { AuthGuard } from '@nestjs/passport'
import { UsersService } from './users.service'
import { UpdateRoleDto } from '@orion/types/dto'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { UserRole } from '@orion/types'
import { UserListResponseDto, UserManagementResponseDto } from '@orion/types/user'

@ApiTags('Admin - User Management')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Get all users with optional role filter' })
  @ApiQuery({ name: 'role', required: false, enum: UserRole, description: 'Filter users by role' })
  @ApiResponse({ status: 200, description: 'Return all users for admin management' })
  async findAllUsers(
    @Query('role') roleFilter?: UserRole
  ): Promise<UserListResponseDto[]> {
    return this.usersService.findAllUsers(roleFilter)
  }

  @Patch(':id/role')
  @ApiOperation({ summary: 'Change user role (Admin only)' })
  @ApiResponse({ status: 200, description: 'User role updated successfully' })
  @ApiResponse({ status: 403, description: 'Cannot modify own role' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async updateUserRole(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() updateRoleDto: UpdateRoleDto,
    @Request() req: any
  ): Promise<UserManagementResponseDto> {
    const requestingUserId = req.user.userId || req.user.sub
    const updatedUser = await this.usersService.updateUserRole(id, updateRoleDto, requestingUserId)
    return {
      message: 'User role updated successfully',
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        name: updatedUser.name,
        role: updatedUser.role,
        isActive: updatedUser.isActive ?? true, 
        phone: updatedUser.phone ?? null,
        joinedBy: updatedUser.joinedBy,
        joiningStatus: updatedUser.joiningStatus ?? null,
        createdAt: updatedUser.createdAt,
        updatedAt: updatedUser.updatedAt
      }
    }
  }

  @Patch(':id/deactivate')
  @ApiOperation({ summary: 'Deactivate user account (Admin only)' })
  @ApiResponse({ status: 200, description: 'User deactivated successfully' })
  @ApiResponse({ status: 403, description: 'Cannot deactivate own account' })
  @ApiResponse({ status: 404, description: 'User not found' })
  @ApiResponse({ status: 400, description: 'User is already deactivated' })
  async deactivateUser(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Request() req: any
  ): Promise<UserManagementResponseDto> {
    const requestingUserId = req.user.userId || req.user.sub
    await this.usersService.deactivateUser(id, requestingUserId)
    return {
      message: 'User deactivated successfully'
    }
  }

  @Patch(':id/activate')
  @ApiOperation({ summary: 'Reactivate user account (Admin only)' })
  @ApiResponse({ status: 200, description: 'User activated successfully' })
  @ApiResponse({ status: 404, description: 'User not found' })
  @ApiResponse({ status: 400, description: 'User is already active' })
  async activateUser(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string
  ): Promise<UserManagementResponseDto> {
    await this.usersService.activateUser(id)
    return {
      message: 'User activated successfully'
    }
  }
}
