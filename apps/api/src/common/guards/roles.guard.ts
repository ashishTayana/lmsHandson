import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { UserRole } from '@orion/types'
import { ROLES_KEY } from '../decorators/roles.decorator'

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ])
    
    if (!requiredRoles) {
      return true
    }
    
    const { user } = context.switchToHttp().getRequest()
    
    if (!user) {
      throw new UnauthorizedException('User not authenticated')
    }
    
    // Safely handle user role checking
    const userRole = user?.role
    if (!userRole) {
      console.log('RolesGuard: User has no role defined', { user })
      throw new UnauthorizedException('User role not defined')
    }
    
    const hasRole = requiredRoles.some((role) => userRole === role)
    
    if (!hasRole) {
      console.log('RolesGuard: Access denied', { userRole, requiredRoles })
      throw new UnauthorizedException(
        `Access denied: ${userRole} role is not authorized for this operation`
      )
    }
    
    return true
  }
}