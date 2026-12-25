import { NotFoundException } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsInt, Min } from 'class-validator';

/** Keep in step with BULK_DELETE_MAX in frontend/src/components/data-table/bulk-delete.tsx. */
export const BULK_DELETE_MAX = 100;

/** Body of every POST /<resource>/bulk-delete that finds its records by numeric ID. */
export class BulkIdsDto {
  @ApiProperty({ type: [Number], example: [1, 2], description: `1 to ${BULK_DELETE_MAX} different IDs` })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(BULK_DELETE_MAX)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  ids: number[];
}

export interface BulkDeleteResult {
  deleted: number;
}

/** Bulk deletes are all or nothing: one missing record refuses the whole request. `plural` is, for example, "employees". */
export function assertAllFound(wanted: number, found: number, plural: string): void {
  if (found === wanted) return;
  const missing = wanted - found;
  throw new NotFoundException(`Nothing was deleted, because ${missing} of the selected ${plural} no longer ${missing === 1 ? 'exists' : 'exist'}.`);
}
