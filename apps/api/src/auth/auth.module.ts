import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { PassportModule } from '@nestjs/passport'
import { ConfigModule } from '@nestjs/config'
import { AuthService } from './auth.service'
import { AuthController } from './auth.controller'
import { UsersModule } from '../users/users.module'
import { MailModule } from '../mail/mail.module'
import { JwtStrategy } from './jwt.strategy'
import { JwtMicrosoftStrategy } from './jwt-microsoft.strategy'
import { LocalStrategy } from './local.strategy'
import { AdminSsoAuthGuard } from './admin-sso.guard'

@Module({
  imports: [
    UsersModule,
    MailModule,
    PassportModule,
    ConfigModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'your-secret-key',
      signOptions: { expiresIn: '5d' }, // 5 days session
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, JwtMicrosoftStrategy, LocalStrategy, AdminSsoAuthGuard],
  exports: [AuthService],
})
export class AuthModule {}