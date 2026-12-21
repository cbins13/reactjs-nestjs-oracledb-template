import { Body, Controller, Get, HttpStatus, Post, Res } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import { RequirePermissions } from "../access-control/decorators/require-permissions.decorator";
import { Public } from "../auth/decorators/public.decorator";
import { ReserveTicketDto, SaveTicketDto } from "./queue-issuance.dto";
import { QueueIssuanceService } from "./queue-issuance.service";

@ApiTags("clinic queue")
@Controller("clinicQueue")
export class QueueIssuanceController {
  constructor(private readonly queue: QueueIssuanceService) {}

  @Public()
  @Get("getQueueStatus")
  getStatus() {
    return this.queue.getStatus();
  }

  @Public()
  @Get("getConsultationStats")
  getConsultationStats() {
    return this.queue.getConsultationStats();
  }

  @Public()
  @Post("reserveTicket")
  reserve(@Body() input: ReserveTicketDto) {
    return this.queue.reserve(input);
  }

  @Public()
  @Post("saveTicket")
  async save(
    @Body() input: SaveTicketDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const ticket = await this.queue.save(input);
    if ("alreadySaved" in ticket) response.status(HttpStatus.OK);
    return ticket;
  }

  @ApiBearerAuth("access-token")
  @RequirePermissions("hsu.tickets.issue-priority")
  @Post("savePriorityTicket")
  async savePriority(
    @Body() input: SaveTicketDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const ticket = await this.queue.savePriority(input);
    if ("alreadySaved" in ticket) response.status(HttpStatus.OK);
    return ticket;
  }
}
