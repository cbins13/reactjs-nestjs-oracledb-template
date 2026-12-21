import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Put,
  Req,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { RequirePermissions } from "../access-control/decorators/require-permissions.decorator";
import type { RequestWithUser } from "../auth/types/request-with-user";
import {
  AssignStaffDto,
  BulkVoidDto,
  ConsultationLimitsDto,
  QueueStatusDto,
  TicketIdDto,
  TicketStatusDto,
} from "./queue-admin.dto";
import { QueueAdminService } from "./queue-admin.service";

@ApiTags("clinic queue admin")
@ApiBearerAuth("access-token")
@Controller("clinicQueue")
export class QueueAdminController {
  constructor(private readonly queue: QueueAdminService) {}

  @RequirePermissions("hsu.admin.view")
  @Get("admin/tickets")
  listToday() {
    return this.queue.listToday();
  }

  @RequirePermissions("hsu.directory.view")
  @Get("getDoctorsList")
  listStaff() {
    return this.queue.listStaff();
  }

  @RequirePermissions("hsu.admin.edit")
  @Post("updateTicketStatus")
  @HttpCode(200)
  changeStatus(@Body() { ticketId, status }: TicketStatusDto) {
    return this.queue.changeStatus(ticketId, status);
  }

  @RequirePermissions("hsu.admin.edit", "hsu.directory.view")
  @Post("assignDoctorToTicket")
  @HttpCode(200)
  assign(@Body() { ticketId, doctorId }: AssignStaffDto) {
    return this.queue.assign(ticketId, doctorId);
  }

  @RequirePermissions("hsu.admin.edit")
  @Post("voidTicket")
  @HttpCode(200)
  voidTicket(@Body() { ticketId }: TicketIdDto, @Req() req: RequestWithUser) {
    return this.queue.voidTicket(ticketId, req.user.username);
  }

  @RequirePermissions("hsu.admin.edit")
  @Post("restoreTicket")
  @HttpCode(200)
  restore(@Body() { ticketId }: TicketIdDto) {
    return this.queue.restoreTicket(ticketId);
  }

  @RequirePermissions("hsu.admin.edit")
  @Get("voidUnservedTickets/preview")
  previewBulkVoid() {
    return this.queue.previewBulkVoid();
  }

  @RequirePermissions("hsu.admin.edit")
  @Post("voidUnservedTickets")
  @HttpCode(200)
  bulkVoid(@Body() { ticketIds }: BulkVoidDto, @Req() req: RequestWithUser) {
    return this.queue.bulkVoid(ticketIds, req.user.username);
  }

  @RequirePermissions("hsu.admin.edit")
  @Post("toggleQueueStatus")
  @HttpCode(200)
  toggle(@Body() { status }: QueueStatusDto) {
    return this.queue.toggle(status);
  }

  @RequirePermissions("hsu.admin.edit")
  @Post("resetQueue")
  @HttpCode(200)
  reset() {
    return this.queue.reset();
  }

  @RequirePermissions("hsu.admin.edit")
  @Put("consultLimit")
  setLimits(@Body() { amLimit, pmLimit }: ConsultationLimitsDto) {
    return this.queue.setLimits(amLimit, pmLimit);
  }
}
