import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../access-control/decorators/require-permissions.decorator';
import { AuditsService, AuditFacets, AuditPage } from './audits.service';
import { ListAuditsQueryDto } from './dto/list-audits-query.dto';

@ApiTags('audits')
@ApiBearerAuth('access-token')
@ApiForbiddenResponse({ description: 'Missing the audits.view permission' })
@RequirePermissions('audits.view')
@Controller('audits')
export class AuditsController {
  constructor(private readonly audits: AuditsService) {}

  @Get()
  @ApiOperation({ summary: 'List audit events, newest first, with optional filters and paging' })
  @ApiOkResponse({ description: '{ items, total, page, limit }; oldValues and newValues are parsed JSON' })
  list(@Query() query: ListAuditsQueryDto): Promise<AuditPage> {
    return this.audits.list(query);
  }

  @Get('facets')
  @ApiOperation({ summary: 'Distinct events, record types and tags, for filter dropdowns' })
  facets(): Promise<AuditFacets> {
    return this.audits.facets();
  }
}
