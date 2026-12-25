import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Req,
} from "@nestjs/common";
import { RequirePermissions } from "../access-control/decorators/require-permissions.decorator";
import type { Request } from "express";
import { auditContext } from "../audits/audit-context";
import { BulkIdsDto } from "../common/bulk-delete";
import { ReportInput, StaffInput } from "./hsu-workspaces.dto";
import { HsuWorkspacesService } from "./hsu-workspaces.service";

@Controller("clinicQueue")
export class HsuWorkspacesController {
  constructor(private readonly service: HsuWorkspacesService) {}

  @RequirePermissions("hsu.directory.create")
  @Post("doctors")
  add(@Body() input: StaffInput) {
    return this.service.addStaff(input);
  }

  @RequirePermissions("hsu.directory.edit")
  @Put("doctors/:id")
  edit(@Param("id", ParseIntPipe) id: number, @Body() input: StaffInput) {
    return this.service.updateStaff(id, input);
  }

  @RequirePermissions("hsu.directory.delete")
  @Delete("doctors/:id")
  remove(@Param("id", ParseIntPipe) id: number, @Req() req: Request) {
    return this.service.removeStaff(id, auditContext(req));
  }

  @RequirePermissions("hsu.directory.delete")
  @Post("doctors/bulk-delete")
  @HttpCode(200)
  removeMany(@Body() { ids }: BulkIdsDto, @Req() req: Request) {
    return this.service.removeManyStaff(ids, auditContext(req));
  }

  @RequirePermissions("hsu.reports.view")
  @Post("getGeneratedReport")
  @HttpCode(200)
  report(@Body() input: ReportInput) {
    return this.service.report(input);
  }
}
