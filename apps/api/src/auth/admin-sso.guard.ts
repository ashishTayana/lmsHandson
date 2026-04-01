import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'
import { UserRole } from '@orion/types'

@Injectable()
export class AdminSsoAuthGuard extends AuthGuard('jwt-microsoft') {
  override canActivate(context: ExecutionContext) {
    return super.canActivate(context)
  }

  override handleRequest(err: any, user: any, info: any) {
    if (err || !user) {
      throw err || new UnauthorizedException('Microsoft SSO authentication required')
    }

    // Ensure user has admin or trainer privileges
    const allowedRoles = [UserRole.ADMIN, UserRole.INSTRUCTOR]
    if (!allowedRoles.includes(user.role)) {
      throw new UnauthorizedException(
        `Access denied: ${user.role} role is not authorized for admin operations`
      )
    }

    // Ensure user authenticated via Microsoft SSO
    if (user.provider !== 'microsoft') {
      throw new UnauthorizedException('Microsoft SSO authentication required for admin access')
    }

    return user
  }
}