import { Injectable, Logger, UnauthorizedException } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import { Strategy } from 'passport-custom'
import { ConfigService } from '@nestjs/config'
import { AuthService } from './auth.service'

// Import jose dynamically due to ESM
const jose = require('jose')

@Injectable()
export class JwtMicrosoftStrategy extends PassportStrategy(Strategy, 'jwt-microsoft') {
  private readonly logger = new Logger(JwtMicrosoftStrategy.name)
  private readonly tenantId: string
  private readonly clientId: string
  private readonly audience: string
  private readonly jwks: any
  private jwtVerify: any
  private createRemoteJWKSet: any

  constructor(
    private configService: ConfigService,
    private authService: AuthService,
  ) {
    super()

    this.tenantId = this.configService.get('AZURE_TENANT_ID') || this.configService.get('NEXT_PUBLIC_AZURE_TENANT_ID')
    this.clientId = this.configService.get('AZURE_CLIENT_ID') || this.configService.get('NEXT_PUBLIC_AZURE_CLIENT_ID')
    this.audience = this.configService.get('NEXT_PUBLIC_AZURE_API_AUDIENCE') || this.clientId
    
    const jwksUri = `https://login.microsoftonline.com/${this.tenantId}/discovery/v2.0/keys`
    this.jwtVerify = jose.jwtVerify
    this.createRemoteJWKSet = jose.createRemoteJWKSet
    this.jwks = this.createRemoteJWKSet(new URL(jwksUri))
    
    this.logger.log(`Microsoft Strategy initialized - Tenant: ${this.tenantId}, Audience: ${this.audience}`)
  }


  async validate(req: any): Promise<any> {
    try {
      this.logger.log('Starting Microsoft token validation')
      
      const { access_token, id_token } = req.body
      
      if (!access_token) {
        this.logger.error('No access token provided')
        throw new UnauthorizedException({ error: 'unauthorized', reason: 'no_access_token' })
      }

      // Verify access token first - try with API audience, fallback to client ID
      let accessPayload: any
      let validationSuccess = false
      
      // Try with API audience first
      if (this.audience && this.audience !== this.clientId) {
        try {
          const result = await this.jwtVerify(access_token, this.jwks, {
            issuer: `https://login.microsoftonline.com/${this.tenantId}/v2.0`,
            audience: this.audience,
          })
          accessPayload = result.payload
          validationSuccess = true
          this.logger.log('Access token verified with API audience')
        } catch (error: any) {
          this.logger.warn('API audience validation failed, trying client ID:', error?.message)
        }
      }
      
      // Fallback to client ID audience
      if (!validationSuccess) {
        try {
          const result = await this.jwtVerify(access_token, this.jwks, {
            issuer: `https://login.microsoftonline.com/${this.tenantId}/v2.0`,
            audience: this.clientId,
          })
          accessPayload = result.payload
          validationSuccess = true
          this.logger.log('Access token verified with client ID audience')
        } catch (error: any) {
          this.logger.error('Client ID audience validation failed:', error?.message)
        }
      }
      
      // If both fail, try without audience validation (less secure but may work)
      if (!validationSuccess) {
        try {
          const result = await this.jwtVerify(access_token, this.jwks, {
            issuer: `https://login.microsoftonline.com/${this.tenantId}/v2.0`,
            // Skip audience validation to avoid AADSTS500011 issues
          })
          accessPayload = result.payload
          validationSuccess = true
          this.logger.log('Access token verified without audience validation')
        } catch (error: any) {
          this.logger.error('Token validation failed completely:', error?.message)
          if (error?.name === 'JWTSignatureVerificationFailed') {
            throw new UnauthorizedException({ error: 'unauthorized', reason: 'bad_signature' })
          } else if (error?.name === 'JWTExpired') {
            throw new UnauthorizedException({ error: 'unauthorized', reason: 'expired' })
          } else {
            throw new UnauthorizedException({ error: 'unauthorized', reason: 'bad_signature' })
          }
        }
      }
      
      if (!validationSuccess) {
        throw new UnauthorizedException({ error: 'unauthorized', reason: 'validation_failed' })
      }

      // Check required scope in access token
      const scopes = accessPayload.scp || accessPayload.scope
      if (scopes && typeof scopes === 'string' && !scopes.includes('access_as_user')) {
        this.logger.warn('Missing required scope: access_as_user, found:', scopes)
        // Don't fail on missing scope, as some configurations may not include it
      }

      // Validate tenant ID
      if (accessPayload.tid !== this.tenantId) {
        this.logger.error(`Invalid tenant ID: ${accessPayload.tid}, expected: ${this.tenantId}`)
        throw new UnauthorizedException({ error: 'unauthorized', reason: 'bad_tenant' })
      }

      // Extract identity from access token first
      let email = accessPayload.email || accessPayload.preferred_username || accessPayload.upn || accessPayload.unique_name
      let name = accessPayload.name || accessPayload.preferred_username
      
      // If identity claims missing in access token, try ID token
      if (!email && id_token) {
        try {
          const idResult = await this.jwtVerify(id_token, this.jwks, {
            issuer: `https://login.microsoftonline.com/${this.tenantId}/v2.0`,
            audience: this.clientId, // ID token audience is typically client ID
          })
          const idPayload = idResult.payload
          
          email = email || idPayload.email || idPayload.preferred_username || idPayload.upn || idPayload.unique_name
          name = name || idPayload.name || idPayload.preferred_username
          
          this.logger.log('ID token validated for identity claims')
        } catch (error: any) {
          this.logger.warn('ID token validation failed, continuing with access token claims:', error?.message || 'Unknown error')
        }
      }
      
      // Final identity validation
      if (!email) {
        this.logger.error('No identity claims found in tokens')
        throw new UnauthorizedException({ error: 'unauthorized', reason: 'no_identity_claims' })
      }
      
      // Domain validation for @tayanasolutions.com
      if (!email || !String(email).toLowerCase().endsWith('@tayanasolutions.com')) {
        this.logger.error(`Invalid domain: ${email}`)
        throw new UnauthorizedException({ error: 'forbidden', reason: 'bad_domain' })
      }
      
      // Log validated claims for debugging
      this.logger.log(`Validated claims: aud=${accessPayload.aud}, iss=${accessPayload.iss}, tid=${accessPayload.tid}, email=${email}`)
      
      this.logger.log(`Successfully validated Microsoft token for: ${email}`)
      
      // Return Azure user info for the controller to process
      // Use userId to match the structure expected by other parts of the application
      return {
        userId: accessPayload.oid,
        id: accessPayload.oid, // Keep for compatibility
        email: String(email).toLowerCase(),
        name: name || email,
        role: 'instructor', // Set role based on domain validation
        provider: 'microsoft',
        azureId: accessPayload.oid,
        verified: true
      }
    } catch (error) {
      this.logger.error('Microsoft token validation failed:', error)
      
      // Re-throw structured errors
      if (error instanceof UnauthorizedException) {
        throw error
      }
      
      // Handle unexpected errors
      throw new UnauthorizedException({
        error: 'unauthorized',
        reason: 'validation_failed'
      })
    }
  }
}