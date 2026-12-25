import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../access-control/decorators/require-permissions.decorator';
import { SearchStudentsDto, StudentIdDto } from './guidance-students.dto';
import { GuidanceStudentsService, StudentProfile, StudentSearchResult, TermGrades } from './guidance-students.service';

/** Read-only. These use POST so student names and ID numbers stay out of URLs and access logs. */
@ApiTags('guidance')
@ApiBearerAuth('access-token')
@ApiForbiddenResponse({ description: 'Missing the required guidance permission' })
@RequirePermissions('guidance.basic-information.view')
@Controller('guidance/students')
export class GuidanceStudentsController {
  constructor(private readonly students: GuidanceStudentsService) {}

  @Post('search')
  @HttpCode(200)
  @RequirePermissions('guidance.students.search')
  @ApiOperation({ summary: 'Find students by the start of their ID number or name' })
  @ApiOkResponse({ description: '{ students, truncated }' })
  search(@Body() input: SearchStudentsDto): Promise<StudentSearchResult> {
    return this.students.search(input);
  }

  @Post('profile')
  @HttpCode(200)
  @ApiOperation({ summary: 'Personal and contact information for one student' })
  @ApiNotFoundResponse({ description: 'No student has this ID number' })
  profile(@Body() { id }: StudentIdDto): Promise<StudentProfile> {
    return this.students.profile(id);
  }

  @Post('grade-history')
  @HttpCode(200)
  @ApiOperation({ summary: 'Unit totals per term, latest first' })
  async gradeHistory(@Body() { id }: StudentIdDto): Promise<{ gradeHistory: TermGrades[] }> {
    return { gradeHistory: await this.students.gradeHistory(id) };
  }
}
