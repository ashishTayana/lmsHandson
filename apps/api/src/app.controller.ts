import { Controller, Get } from '@nestjs/common'
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger'
import { AppService } from './app.service'

@ApiTags('Health')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({ summary: 'Health check endpoint' })
  @ApiResponse({ status: 200, description: 'API is healthy' })
  getHello(): string {
    return this.appService.getHello()
  }

  @Get('health')
  @ApiOperation({ summary: 'Detailed health check' })
  @ApiResponse({ status: 200, description: 'Returns system health information' })
  getHealth() {
    return this.appService.getHealth()
  }

  @Get('admin/dashboard/stats')
  @ApiOperation({ summary: 'Get dashboard statistics' })
  @ApiResponse({ status: 200, description: 'Returns dashboard statistics' })
  getDashboardStats() {
    return this.appService.getDashboardStats()
  }

  @Get('public/stats')
  @ApiOperation({ summary: 'Get public academy statistics for landing page' })
  @ApiResponse({ status: 200, description: 'Returns public academy statistics' })
  getPublicStats() {
    return this.appService.getPublicStats()
  }
}