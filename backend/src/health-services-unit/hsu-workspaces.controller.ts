import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from "@nestjs/common";
import { RequirePermissions } from "../access-control/decorators/require-permissions.decorator";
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
  remove(@Param("id", ParseIntPipe) id: number) {
    return this.service.removeStaff(id);
  }

  @RequirePermissions("hsu.reports.view")
  @Post("getGeneratedReport")
  @HttpCode(200)
  report(@Body() input: ReportInput) {
    return this.service.report(input);
  }
}
