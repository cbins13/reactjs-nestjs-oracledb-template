import { Body, Controller, HttpCode, Patch, Post, Req } from '@nestjs/common';
import {
  ApiBearerAuth, ApiConflictResponse, ApiCreatedResponse, ApiForbiddenResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags,
} from '@nestjs/swagger';
import { RequirePermissions } from '../access-control/decorators/require-permissions.decorator';
import { auditContext } from '../audits/audit-context';
import type { RequestWithUser } from '../auth/types/request-with-user';
import { CreateCommentDto, UpdateCommentDto } from './guidance-comments.dto';
import { GuidanceCommentsService } from './guidance-comments.service';
import { StudentIdDto } from './guidance-students.dto';

@ApiTags('guidance')
@ApiBearerAuth('access-token')
@ApiForbiddenResponse({ description: 'Missing the required guidance permission' })
@RequirePermissions('guidance.comments.view')
@Controller('guidance/comments')
export class GuidanceCommentsController {
  constructor(private readonly comments: GuidanceCommentsService) {}

  /** POST keeps the student's ID number out of URLs and access logs. */
  @Post('list')
  @HttpCode(200)
  @ApiOperation({ summary: 'A student’s Guidance Office comments and the categories to choose from' })
  @ApiOkResponse({ description: '{ comments, categories }' })
  list(@Body() { id }: StudentIdDto) {
    return this.comments.list(id);
  }

  @Post()
  @RequirePermissions('guidance.comments.create')
  @ApiOperation({ summary: 'Add a comment as the signed-in user' })
  @ApiCreatedResponse()
  @ApiConflictResponse({ description: 'The student already has a comment in that category for that term' })
  create(@Body() input: CreateCommentDto, @Req() req: RequestWithUser) {
    return this.comments.create(input, req.user.username, auditContext(req));
  }

  @Patch()
  @RequirePermissions('guidance.comments.edit')
  @ApiOperation({ summary: 'Change one comment, found by its original term and category' })
  @ApiOkResponse()
  @ApiNotFoundResponse({ description: 'The comment no longer exists' })
  @ApiConflictResponse({ description: 'The student already has a comment in that category for that term' })
  update(@Body() input: UpdateCommentDto, @Req() req: RequestWithUser) {
    return this.comments.update(input, auditContext(req));
  }
}
