import { Module } from '@nestjs/common';
import { AuditsModule } from '../audits/audits.module';
import { GuidanceCommentsController } from './guidance-comments.controller';
import { GuidanceCommentsService } from './guidance-comments.service';
import { GuidanceDatabase } from './guidance-database';
import { GuidanceReferralsController } from './guidance-referrals.controller';
import { GuidanceReferralsService } from './guidance-referrals.service';
import { GuidanceReportsController } from './guidance-reports.controller';
import { GuidanceReportsService } from './guidance-reports.service';
import { GuidanceStudentsController } from './guidance-students.controller';
import { GuidanceStudentsService } from './guidance-students.service';

@Module({
  imports: [AuditsModule],
  controllers: [GuidanceStudentsController, GuidanceCommentsController, GuidanceReferralsController, GuidanceReportsController],
  providers: [GuidanceDatabase, GuidanceStudentsService, GuidanceCommentsService, GuidanceReferralsService, GuidanceReportsService],
})
export class GuidanceModule {}
