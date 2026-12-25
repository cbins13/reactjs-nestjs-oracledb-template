import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { StudentIdDto } from './guidance-students.dto';

export class CreateCommentDto extends StudentIdDto {
  @ApiProperty({ example: '20271', description: 'Five digits: the year the academic year ends, then 1, 2 or 3' })
  @IsString() @Matches(/^\d{5}$/, { message: 'Enter a five-digit term, for example 20271.' })
  term: string;

  @ApiProperty({ example: 9, description: 'COMENT.COMM_CD of a Guidance Office category' })
  @IsInt({ message: 'Choose a category.' })
  categoryCode: number;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Up to 1500 bytes' })
  @IsOptional() @IsString()
  notes?: string | null;
}

/** The original term and category find the comment; together with the ID number they are its key. */
export class UpdateCommentDto extends CreateCommentDto {
  @ApiProperty({ example: '20271' })
  @IsString() @MaxLength(5)
  originalTerm: string;

  @ApiProperty({ example: 9 })
  @IsInt()
  originalCategoryCode: number;

  @ApiPropertyOptional({ enum: ['', 'OK'], description: 'Leave out to keep the current status' })
  @IsOptional() @IsIn(['', 'OK'])
  status?: '' | 'OK';
}
