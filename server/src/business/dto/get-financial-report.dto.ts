import { IsDateString, IsOptional } from 'class-validator';

export class GetFinancialReportDto {
  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @IsOptional()
  @IsDateString()
  toDate?: string;
}
