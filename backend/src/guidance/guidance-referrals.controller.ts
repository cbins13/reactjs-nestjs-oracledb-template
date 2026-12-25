import { Body, Controller, Delete, HttpCode, Patch, Post, Req } from '@nestjs/common';
import {
  ApiBearerAuth, ApiConflictResponse, ApiCreatedResponse, ApiForbiddenResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags,
} from '@nestjs/swagger';
import { RequirePermissions } from '../access-control/decorators/require-permissions.decorator';
import { auditContext } from '../audits/audit-context';
import type { RequestWithUser } from '../auth/types/request-with-user';
import type { BulkDeleteResult } from '../common/bulk-delete';
import { BulkDeleteReferralsDto, CreateReferralDto, DeleteReferralDto, UpdateReferralDto } from './guidance-referrals.dto';
import { GuidanceReferralsService } from './guidance-referrals.service';
import { StudentIdDto } from './guidance-students.dto';

@ApiTags('guidance')
@ApiBearerAuth('access-token')
@ApiForbiddenResponse({ description: 'Missing the required guidance permission' })
@RequirePermissions('guidance.referrals.view')
@Controller('guidance/referrals')
export class GuidanceReferralsController {
  constructor(private readonly referrals: GuidanceReferralsService) {}

  /** Student ID numbers travel in the body, which keeps them out of URLs and access logs. */
  @Post('list')
  @HttpCode(200)
  @ApiOperation({ summary: 'A student’s referrals, with the options and enrollments to choose from' })
  @ApiOkResponse({ description: '{ referrals, options, enrollments }' })
  list(@Body() { id }: StudentIdDto) {
    return this.referrals.list(id);
  }

  @Post()
  @RequirePermissions('guidance.referrals.create')
  @ApiOperation({ summary: 'Add the student’s referral for a term' })
  @ApiCreatedResponse()
  @ApiConflictResponse({ description: 'The student already has a referral for that term' })
  create(@Body() input: CreateReferralDto, @Req() req: RequestWithUser) {
    return this.referrals.create(input, auditContext(req));
  }

  @Patch()
  @RequirePermissions('guidance.referrals.edit')
  @ApiOperation({ summary: 'Replace a referral, found by its original term' })
  @ApiOkResponse()
  @ApiNotFoundResponse({ description: 'The referral no longer exists' })
  @ApiConflictResponse({ description: 'Someone else changed it, or the new term already has a referral' })
  update(@Body() input: UpdateReferralDto, @Req() req: RequestWithUser) {
    return this.referrals.update(input, auditContext(req));
  }

  @Post('bulk-delete')
  @HttpCode(200)
  @RequirePermissions('guidance.referrals.delete')
  @ApiOperation({ summary: 'Permanently delete several referrals of one student: all of them, or none' })
  @ApiOkResponse({ description: '{ deleted }' })
  @ApiNotFoundResponse({ description: 'A referral no longer exists' })
  @ApiConflictResponse({ description: 'Someone else changed one of them' })
  removeMany(@Body() input: BulkDeleteReferralsDto, @Req() req: RequestWithUser): Promise<BulkDeleteResult> {
    return this.referrals.removeMany(input, auditContext(req));
  }

  @Delete()
  @RequirePermissions('guidance.referrals.delete')
  @ApiOperation({ summary: 'Permanently delete a referral and everything recorded with it' })
  @ApiOkResponse()
  @ApiNotFoundResponse({ description: 'The referral no longer exists' })
  @ApiConflictResponse({ description: 'Someone else changed it' })
  remove(@Body() input: DeleteReferralDto, @Req() req: RequestWithUser) {
    return this.referrals.remove(input, auditContext(req));
  }
}
