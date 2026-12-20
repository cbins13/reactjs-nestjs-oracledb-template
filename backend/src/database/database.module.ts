import { Global, Module } from '@nestjs/common';
import { DatabaseInfoService } from './database-info.service';
import { TransactionService } from './transaction.service';

@Global()
@Module({
  providers: [TransactionService, DatabaseInfoService],
  exports: [TransactionService],
})
export class DatabaseModule {}
