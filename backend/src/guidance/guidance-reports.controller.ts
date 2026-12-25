import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../access-control/decorators/require-permissions.decorator';
import { GuidanceReportDto } from './guidance-reports.dto';
import { GuidanceReportsService } from './guidance-reports.service';

@ApiTags('guidance')
@ApiBearerAuth('access-token')
@ApiForbiddenResponse({ description: 'Missing the required guidance permission' })
@RequirePermissions('guidance.reports.view')
@Controller('guidance/reports')
export class GuidanceReportsController {
  constructor(private readonly reports: GuidanceReportsService) {}

  @Get('options')
  @ApiOperation({ summary: 'Schools, terms and courses that appear in reportable referrals' })
  @ApiOkResponse({ description: '{ schools, terms, courses }' })
  options() {
    return this.reports.options();
  }

  @Post()
  @HttpCode(200)
  @ApiOperation({ summary: 'Referral reasons counted by school, academic year and term, and optionally course' })
  @ApiOkResponse({ description: '{ rows }' })
  generate(@Body() input: GuidanceReportDto) {
    return this.reports.generate(input);
  }
}
