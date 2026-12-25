import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, Matches, MaxLength } from 'class-validator';

export class SearchStudentsDto {
  @ApiProperty({ enum: ['number', 'text'], description: 'number: ID number, text: student name' })
  @IsIn(['number', 'text'])
  searchType: 'number' | 'text';

  @ApiProperty({ example: 'Santos, Maria', maxLength: 50 })
  @IsString() @MaxLength(50)
  searchInput: string;
}

export class StudentIdDto {
  @ApiProperty({ example: '0123456', description: 'Text, so leading zeros are kept' })
  @IsString() @Matches(/^\d{1,7}$/, { message: 'Enter an ID number of up to 7 digits.' })
  id: string;
}
