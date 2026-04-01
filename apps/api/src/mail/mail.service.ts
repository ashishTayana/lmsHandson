import { Injectable, Logger } from '@nestjs/common'
import { MailService } from '@sendgrid/mail'

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name)
  private mailService: MailService

  constructor() {
    if (!process.env.SENDGRID_API_KEY) {
      this.logger.warn('SENDGRID_API_KEY not set - email functionality will be disabled')
      return
    }

    this.mailService = new MailService()
    this.mailService.setApiKey(process.env.SENDGRID_API_KEY)
    this.logger.log('SendGrid service initialized successfully')
  }

  /**
   * Send OTP email to user for authentication
   */
  async sendOTPEmail(email: string, otp: string): Promise<boolean> {
    if (!this.mailService) {
      this.logger.error('SendGrid not configured - cannot send OTP email')
      return false
    }

    try {
      const fromEmail = process.env.SENDER_EMAIL || 'orion@tayanaacademy.com'
      
      await this.mailService.send({
        to: email,
        from: fromEmail,
        subject: 'Your Tayana Academy Login Code',
        text: `Your Tayana Academy login code: ${otp}. Valid for 5 minutes.`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #00D1FF; margin: 0;">Tayana Academy</h1>
              <p style="color: #666; margin: 5px 0;">Learning Management System</p>
            </div>
            
            <div style="background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); border-radius: 10px; padding: 30px; text-align: center; margin: 20px 0;">
              <h2 style="color: #fff; margin: 0 0 20px 0;">Your Login Code</h2>
              <div style="background: rgba(0, 209, 255, 0.1); border: 2px solid #00D1FF; border-radius: 8px; padding: 20px; margin: 20px 0;">
                <span style="font-size: 32px; font-weight: bold; color: #00D1FF; letter-spacing: 8px;">${otp}</span>
              </div>
              <p style="color: #94a3b8; margin: 20px 0 0 0;">This code will expire in 5 minutes</p>
            </div>
            
            <div style="text-align: center; color: #666; font-size: 14px; margin-top: 30px;">
              <p>If you didn't request this code, please ignore this email.</p>
              <p>© 2025 Tayana Academy. All rights reserved.</p>
            </div>
          </div>
        `
      })

      this.logger.log(`OTP email sent successfully to ${email}`)
      return true
    } catch (error) {
      this.logger.error(`Failed to send OTP email to ${email}:`, error)
      return false
    }
  }

  /**
   * Send certificate completion email with PDF attachment
   */
  async sendCertificateEmail(
    email: string, 
    name: string, 
    courseTitle: string, 
    serialNumber: string, 
    pdfUrl?: string
  ): Promise<boolean> {
    if (!this.mailService) {
      this.logger.error('SendGrid not configured - cannot send certificate email')
      return false
    }

    try {
      const fromEmail = process.env.SENDER_EMAIL || 'admin@tayanasolutions.com'
      
      await this.mailService.send({
        to: email,
        from: fromEmail,
        subject: `🎓 Congratulations! Your Course Completion Certificate - ${courseTitle}`,
        text: `Congratulations ${name}! You have successfully completed "${courseTitle}". Your certificate ${serialNumber} is ready for download.`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #00D1FF; margin: 0;">🎓 Congratulations!</h1>
              <p style="color: #666; margin: 5px 0;">Tayana Academy - Learning Management System</p>
            </div>
            
            <div style="background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); border-radius: 10px; padding: 30px; text-align: center; margin: 20px 0;">
              <h2 style="color: #fff; margin: 0 0 20px 0;">Certificate of Completion</h2>
              
              <div style="background: rgba(0, 209, 255, 0.1); border: 2px solid #00D1FF; border-radius: 8px; padding: 20px; margin: 20px 0;">
                <h3 style="color: #00D1FF; margin: 0 0 15px 0;">Dear ${name},</h3>
                <p style="color: #94a3b8; line-height: 1.6; margin: 0;">
                  We are delighted to inform you that you have successfully completed the course
                </p>
                <h3 style="color: #00D1FF; margin: 15px 0; font-style: italic;">"${courseTitle}"</h3>
                <p style="color: #94a3b8; line-height: 1.6; margin: 0;">
                  Your dedication and commitment to learning excellence have earned you this achievement.
                </p>
              </div>
              
              <div style="margin: 20px 0;">
                <p style="color: #94a3b8; margin: 0;">Certificate ID: <strong style="color: #00D1FF; font-family: monospace;">${serialNumber}</strong></p>
              </div>
              
              ${pdfUrl ? `
                <div style="margin: 25px 0;">
                  <a href="${pdfUrl}" 
                     style="display: inline-block; background: #00D1FF; color: white; padding: 12px 30px; 
                            text-decoration: none; border-radius: 6px; font-weight: bold;">
                    📄 Download Your Certificate
                  </a>
                </div>
              ` : ''}
            </div>
            
            <div style="background: #f8faff; border-radius: 8px; padding: 20px; margin: 20px 0;">
              <h3 style="color: #1e293b; margin: 0 0 15px 0;">What's Next?</h3>
              <ul style="color: #64748b; line-height: 1.8; margin: 0; padding-left: 20px;">
                <li>Add this achievement to your LinkedIn profile</li>
                <li>Explore more advanced courses in our catalog</li>
                <li>Share your success with friends and colleagues</li>
                <li>Apply your new skills in real-world projects</li>
              </ul>
            </div>
            
            <div style="background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 20px 0;">
              <p style="color: #856404; margin: 0; font-size: 14px;">
                <strong>Certificate Verification:</strong> Your certificate can be verified at: 
                <a href="https://tayana-academy.com/verify/${serialNumber}" style="color: #00D1FF;">
                  tayana-academy.com/verify/${serialNumber}
                </a>
              </p>
            </div>
            
            <div style="text-align: center; color: #666; font-size: 14px; margin-top: 30px;">
              <p style="margin: 0;">Thank you for choosing Tayana Academy for your learning journey!</p>
              <p style="margin: 5px 0 0 0;">© 2025 Tayana Academy. All rights reserved.</p>
            </div>
          </div>
        `
      })

      this.logger.log(`Certificate email sent successfully to ${email} for course: ${courseTitle}`)
      return true
    } catch (error) {
      this.logger.error(`Failed to send certificate email to ${email} for course ${courseTitle}:`, error)
      return false
    }
  }

  /**
   * Send welcome email to new learner registrations
   */
  async sendWelcomeEmail(email: string, name: string): Promise<boolean> {
    if (!this.mailService) {
      this.logger.error('SendGrid not configured - cannot send welcome email')
      return false
    }

    try {
      const fromEmail = process.env.SENDER_EMAIL || 'admin@tayanasolutions.com'
      
      await this.mailService.send({
        to: email,
        from: fromEmail,
        subject: 'Welcome to Tayana Academy!',
        text: `Welcome to Tayana Academy, ${name}! Your account has been created successfully.`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #00D1FF; margin: 0;">Welcome to Tayana Academy!</h1>
              <p style="color: #666; margin: 5px 0;">Learning Management System</p>
            </div>
            
            <div style="background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); border-radius: 10px; padding: 30px; margin: 20px 0;">
              <h2 style="color: #fff; margin: 0 0 20px 0;">Hello ${name}!</h2>
              <p style="color: #94a3b8; line-height: 1.6;">
                Your account has been created successfully. You can now log in to access your courses and learning materials.
              </p>
              <p style="color: #94a3b8; line-height: 1.6;">
                We use a secure two-factor authentication system with email verification for your protection.
              </p>
            </div>
            
            <div style="text-align: center; color: #666; font-size: 14px; margin-top: 30px;">
              <p>© 2025 Tayana Academy. All rights reserved.</p>
            </div>
          </div>
        `
      })

      this.logger.log(`Welcome email sent successfully to ${email}`)
      return true
    } catch (error) {
      this.logger.error(`Failed to send welcome email to ${email}:`, error)
      return false
    }
  }

  /**
   * Send learner invitation email with secure signup link
   */
  async sendLearnerInvitationEmail(email: string, name: string, invitationUrl: string): Promise<boolean> {
    if (!this.mailService) {
      this.logger.error('SendGrid not configured - cannot send learner invitation email')
      return false
    }

    try {
      const fromEmail = process.env.SENDER_EMAIL || 'admin@tayanasolutions.com'
      const safeInvitationUrl = invitationUrl || `${process.env.FRONTEND_URL || 'http://localhost:5000'}/invitation`

      await this.mailService.send({
        to: email,
        from: fromEmail,
        subject: 'You are invited to join Tayana Academy',
        text: `Hello ${name},\n\nYou have been invited to join the Tayana Academy learning portal. Click the link below to create your password and get started:\n${safeInvitationUrl}\n\nThis link will expire soon, so please complete your registration at your earliest convenience.`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 640px; margin: 0 auto; padding: 24px; background: #0f172a; color: #e2e8f0;">
            <div style="text-align: center; margin-bottom: 32px;">
              <h1 style="color: #38bdf8; margin: 0; font-size: 28px;">Welcome to Tayana Academy</h1>
              <p style="color: #94a3b8; margin: 8px 0 0; font-size: 16px;">You've been invited to access our learning portal</p>
            </div>

            <div style="background: linear-gradient(135deg, rgba(14,165,233,0.2), rgba(59,130,246,0.15)); border-radius: 12px; padding: 24px; margin-bottom: 24px;">
              <p style="margin: 0 0 16px; font-size: 16px; color: #e2e8f0;">Hello ${name},</p>
              <p style="margin: 0 0 16px; color: #cbd5f5; line-height: 1.6;">
                We're excited to invite you to Tayana Academy. Click the button below to create your password and activate your learner account.
              </p>
              <div style="text-align: center; margin: 24px 0;">
                <a href="${safeInvitationUrl}" style="display: inline-block; padding: 14px 32px; background: #38bdf8; color: #0f172a; text-decoration: none; border-radius: 9999px; font-weight: bold;">
                  Accept Invitation
                </a>
              </div>
              <p style="margin: 0; color: #94a3b8; font-size: 14px;">This link will expire in a few days for security purposes.</p>
            </div>

            <div style="background: rgba(15,23,42,0.9); border-left: 4px solid #38bdf8; padding: 16px; border-radius: 8px;">
              <p style="margin: 0; color: #cbd5f5; font-size: 14px;">
                If the button doesn't work, copy and paste this link into your browser:<br>
                <a href="${safeInvitationUrl}" style="color: #38bdf8; word-break: break-all;">${safeInvitationUrl}</a>
              </p>
            </div>

            <div style="text-align: center; color: #64748b; font-size: 12px; margin-top: 32px;">
              <p style="margin: 0;">If you weren't expecting this invitation, you can safely ignore this email.</p>
              <p style="margin: 8px 0 0;">© ${new Date().getFullYear()} Tayana Academy. All rights reserved.</p>
            </div>
          </div>
        `,
      })

      this.logger.log(`Learner invitation email sent successfully to ${email}`)
      return true
    } catch (error) {
      this.logger.error(`Failed to send learner invitation email to ${email}:`, error)
      return false
    }
  }

  /**
   * Send password reset email with secure reset link
   */
  async sendPasswordResetEmail(email: string, name: string, resetToken: string): Promise<boolean> {
    if (!this.mailService) {
      this.logger.error('SendGrid not configured - cannot send password reset email')
      return false
    }

    try {
      const fromEmail = process.env.SENDER_EMAIL || 'admin@tayanasolutions.com'
      const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:5000'}/reset-password?token=${resetToken}`
      
      await this.mailService.send({
        to: email,
        from: fromEmail,
        subject: 'Reset Your Tayana Academy Password',
        text: `Reset your password by clicking: ${resetUrl}. This link expires in 15 minutes.`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #00D1FF; margin: 0;">Tayana Academy</h1>
              <p style="color: #666; margin: 5px 0;">Password Reset Request</p>
            </div>
            
            <div style="background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); border-radius: 10px; padding: 30px; margin: 20px 0;">
              <h2 style="color: #fff; margin: 0 0 20px 0;">Hello ${name}!</h2>
              <p style="color: #94a3b8; line-height: 1.6; margin: 0 0 20px 0;">
                We received a request to reset your password. Click the button below to create a new password:
              </p>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${resetUrl}" style="background: #00D1FF; color: #000; padding: 15px 30px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
                  Reset Password
                </a>
              </div>
              
              <p style="color: #94a3b8; line-height: 1.6; margin: 20px 0 0 0; font-size: 14px;">
                This link will expire in 15 minutes for security purposes.
              </p>
            </div>
            
            <div style="background: #fee2e2; border-left: 4px solid #ef4444; padding: 15px; margin: 20px 0;">
              <p style="color: #b91c1c; margin: 0; font-size: 14px;">
                <strong>Security Notice:</strong> If you didn't request this password reset, please ignore this email. Your password will remain unchanged.
              </p>
            </div>
            
            <div style="text-align: center; color: #666; font-size: 14px; margin-top: 30px;">
              <p style="margin: 0;">If the button doesn't work, copy and paste this link:</p>
              <p style="margin: 5px 0; word-break: break-all;">${resetUrl}</p>
              <p style="margin: 15px 0 0 0;">© 2025 Tayana Academy. All rights reserved.</p>
            </div>
          </div>
        `
      })

      this.logger.log(`Password reset email sent successfully to ${email}`)
      return true
    } catch (error) {
      this.logger.error(`Failed to send password reset email to ${email}:`, error)
      return false
    }
  }

  /**
   * Send password change confirmation email
   */
  async sendPasswordChangeConfirmationEmail(email: string, name: string): Promise<boolean> {
    if (!this.mailService) {
      this.logger.error('SendGrid not configured - cannot send password change confirmation email')
      return false
    }

    try {
      const fromEmail = process.env.SENDER_EMAIL || 'admin@tayanasolutions.com'
      
      await this.mailService.send({
        to: email,
        from: fromEmail,
        subject: 'Password Changed Successfully - Tayana Academy',
        text: `Your Tayana Academy password has been changed successfully on ${new Date().toLocaleString()}.`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #00D1FF; margin: 0;">Tayana Academy</h1>
              <p style="color: #666; margin: 5px 0;">Security Notification</p>
            </div>
            
            <div style="background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); border-radius: 10px; padding: 30px; margin: 20px 0;">
              <h2 style="color: #fff; margin: 0 0 20px 0;">Password Changed Successfully</h2>
              <p style="color: #94a3b8; line-height: 1.6; margin: 0 0 20px 0;">
                Hello ${name}, this email confirms that your password has been successfully changed.
              </p>
              <p style="color: #94a3b8; line-height: 1.6; margin: 0;">
                <strong>Time:</strong> ${new Date().toLocaleString()}<br>
                <strong>Account:</strong> ${email}
              </p>
            </div>
            
            <div style="background: #dff0d8; border-left: 4px solid #5cb85c; padding: 15px; margin: 20px 0;">
              <p style="color: #3c763d; margin: 0; font-size: 14px;">
                <strong>Security Tip:</strong> If you didn't make this change, please contact support immediately.
              </p>
            </div>
            
            <div style="text-align: center; color: #666; font-size: 14px; margin-top: 30px;">
              <p style="margin: 0;">© 2025 Tayana Academy. All rights reserved.</p>
            </div>
          </div>
        `
      })

      this.logger.log(`Password change confirmation email sent successfully to ${email}`)
      return true
    } catch (error) {
      this.logger.error(`Failed to send password change confirmation email to ${email}:`, error)
      return false
    }
  }
}
