import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus, Logger } from '@nestjs/common'
import { Response } from 'express'
import { QueryFailedError } from 'typeorm'

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name)

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp()
    const response = ctx.getResponse<Response>()
    const request = ctx.getRequest()

    let status: number
    let message: string | object

    if (exception instanceof HttpException) {
      status = exception.getStatus()
      message = exception.getResponse()
    } else if (exception instanceof QueryFailedError) {
      // Handle database errors properly
      status = this.mapQueryFailedError(exception)
      message = this.getQueryFailedMessage(exception)
    } else {
      status = HttpStatus.INTERNAL_SERVER_ERROR
      message = 'Internal server error'
      
      // Log unexpected errors for monitoring  
      this.logger.error('Unexpected error occurred', {
        error: exception,
        url: request.url,
        method: request.method,
      })
      
      // Enhanced error logging for debugging
      console.error('FULL ERROR DETAILS:', exception)
      console.error('ERROR TYPE:', typeof exception)
      console.error('ERROR CONSTRUCTOR:', exception?.constructor?.name)
      if (exception instanceof Error) {
        console.error('Error name:', exception.name)
        console.error('Error message:', exception.message)
        console.error('Error stack:', exception.stack)
      } else {
        console.error('Non-Error exception stringified:', JSON.stringify(exception, null, 2))
      }
    }

    const errorResponse = {
      statusCode: status,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
    }

    response.status(status).json(errorResponse)
  }

  private mapQueryFailedError(error: QueryFailedError): number {
    // Map database constraint violations to appropriate HTTP codes
    if (error.message.includes('duplicate key') || error.message.includes('UNIQUE constraint')) {
      return HttpStatus.CONFLICT
    }
    
    if (error.message.includes('foreign key') || error.message.includes('violates foreign key constraint')) {
      return HttpStatus.BAD_REQUEST
    }
    
    if (error.message.includes('not-null') || error.message.includes('cannot be null')) {
      return HttpStatus.BAD_REQUEST
    }
    
    if (error.message.includes('invalid input syntax for type uuid')) {
      return HttpStatus.BAD_REQUEST
    }

    // Default to 500 for unknown database errors
    return HttpStatus.INTERNAL_SERVER_ERROR
  }

  private getQueryFailedMessage(error: QueryFailedError): string {
    // Log the actual error for debugging
    this.logger.error('Database error details:', {
      message: error.message,
      query: (error as any).query,
      parameters: (error as any).parameters,
      stack: error.stack
    })
    
    // Provide user-friendly messages without exposing database internals
    if (error.message.includes('duplicate key') && error.message.includes('slug')) {
      return 'A course with this slug already exists'
    }
    
    if (error.message.includes('duplicate key')) {
      return 'This record already exists'
    }
    
    if (error.message.includes('foreign key')) {
      return 'Referenced record does not exist'
    }
    
    if (error.message.includes('not-null') || error.message.includes('cannot be null')) {
      return 'Required field is missing'
    }
    
    if (error.message.includes('invalid input syntax for type uuid')) {
      return 'Invalid UUID format provided'
    }

    // Generic message for unknown database errors
    return 'Database operation failed'
  }
}