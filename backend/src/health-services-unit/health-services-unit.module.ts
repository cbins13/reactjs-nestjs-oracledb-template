import { Module } from "@nestjs/common";
import { AuditsModule } from "../audits/audits.module";
import { QueueIssuanceController } from "./queue-issuance.controller";
import { QueueIssuanceService } from "./queue-issuance.service";
import { QueueReceiptService } from "./queue-receipt.service";
import { QueueAdminController } from "./queue-admin.controller";
import { QueueAdminService } from "./queue-admin.service";
import { QueueViewingController } from "./queue-viewing.controller";
import { QueueViewingService } from "./queue-viewing.service";
import { HsuWorkspacesController } from "./hsu-workspaces.controller";
import { HsuWorkspacesService } from "./hsu-workspaces.service";
import { HsuContentController } from "./hsu-content.controller";
import { HsuContentService } from "./hsu-content.service";

@Module({
  imports: [AuditsModule],
  controllers: [
    QueueIssuanceController,
    QueueAdminController,
    QueueViewingController,
    HsuWorkspacesController,
    HsuContentController,
  ],
  providers: [
    QueueIssuanceService,
    QueueReceiptService,
    QueueAdminService,
    QueueViewingService,
    HsuWorkspacesService,
    HsuContentService,
  ],
})
export class HealthServicesUnitModule {}
