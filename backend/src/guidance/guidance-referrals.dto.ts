import { ApiProperty, ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsInt, IsOptional, IsString, Matches, MaxLength, ValidateNested } from 'class-validator';
import { BULK_DELETE_MAX } from '../common/bulk-delete';
import { StudentIdDto } from './guidance-students.dto';

/** The category codes, never their labels, so renaming a category cannot lose a selection. */
export class ReferralSelectionsDto {
  @ApiProperty({ type: [Number], description: 'Reasons for referral: REF_REASONREF.RFF_CD' })
  @IsArray() @ArrayMaxSize(100) @IsInt({ each: true })
  reasons: number[];

  @ApiProperty({ type: [Number], description: 'Reasons given by the student: REF_GIV.GIV_CD' })
  @IsArray() @ArrayMaxSize(100) @IsInt({ each: true })
  reasonsGiven: number[];

  @ApiProperty({ type: [Number], description: 'REF_RECOMMDREF.REC_CD' })
  @IsArray() @ArrayMaxSize(100) @IsInt({ each: true })
  recommendations: number[];

  @ApiProperty({ type: [Number], description: 'Bases for the recommendations: REF_BASISREF.BAS_CD' })
  @IsArray() @ArrayMaxSize(100) @IsInt({ each: true })
  bases: number[];
}

/** Text limits are in bytes, so the service checks them. */
export class CreateReferralDto extends IntersectionType(StudentIdDto, ReferralSelectionsDto) {
  @ApiProperty({ example: '20271', description: 'A term the student was enrolled in' })
  @IsString() @MaxLength(5)
  term: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'BIT', description: 'DEG_NOW.DEG_CD for that term' })
  @IsOptional() @IsString() @MaxLength(3)
  degreeCode?: string | null;

  @ApiPropertyOptional({ type: Number, nullable: true, example: 2, description: 'DEG_NOW.YEAR for that term' })
  @IsOptional() @IsInt()
  yearLevel?: number | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: '2026-08-14', description: 'Required, except when editing a referral that never had one' })
  @IsOptional() @Matches(/^(19|20)\d{2}-\d{2}-\d{2}$/, { message: 'Enter a valid referral date.' })
  date?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Up to 30 bytes' })
  @IsOptional() @IsString()
  referredBy?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Up to 30 bytes' })
  @IsOptional() @IsString()
  counselor?: string | null;

  @ApiProperty()
  @IsBoolean()
  academicDifficulty: boolean;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Up to 1000 bytes' })
  @IsOptional() @IsString()
  otherReasons?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'REFERAL.REFREMARKS. Up to 2000 bytes' })
  @IsOptional() @IsString()
  otherRemarks?: string | null;

  @ApiProperty({ description: 'The prelim grade was submitted' })
  @IsBoolean()
  prelimSubmitted: boolean;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Up to 150 bytes' })
  @IsOptional() @IsString()
  prelimPerformance?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Up to 150 bytes' })
  @IsOptional() @IsString()
  prelimAbsences?: string | null;

  @ApiProperty({ description: 'The midterm grade was submitted' })
  @IsBoolean()
  midtermSubmitted: boolean;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Up to 150 bytes' })
  @IsOptional() @IsString()
  midtermPerformance?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Up to 150 bytes' })
  @IsOptional() @IsString()
  midtermAbsences?: string | null;
}

export class UpdateReferralDto extends CreateReferralDto {
  @ApiProperty({ example: '20262', description: 'Finds the referral, together with the ID number' })
  @IsString() @MaxLength(5)
  originalTerm: string;

  @ApiProperty({ description: 'The version from the list. A changed referral is refused with 409.' })
  @IsString() @MaxLength(64)
  version: string;
}

export class ReferralKeyDto {
  @ApiProperty({ example: '20271' })
  @IsString() @MaxLength(5)
  term: string;

  @ApiProperty({ description: 'The version from the list. A changed referral is refused with 409.' })
  @IsString() @MaxLength(64)
  version: string;
}

export class DeleteReferralDto extends IntersectionType(StudentIdDto, ReferralKeyDto) {}

export class BulkDeleteReferralsDto extends StudentIdDto {
  @ApiProperty({ type: [ReferralKeyDto], description: `1 to ${BULK_DELETE_MAX} referrals of this student` })
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(BULK_DELETE_MAX)
  @ArrayUnique((referral?: ReferralKeyDto) => referral?.term)
  @ValidateNested({ each: true }) @Type(() => ReferralKeyDto)
  referrals: ReferralKeyDto[];
}
