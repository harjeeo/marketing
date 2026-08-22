import { IsArray, IsDateString, IsOptional, IsString, MinLength } from 'class-validator';

export class CreateCampaignDto {
  @IsString()
  @MinLength(1)
  name: string;

  @IsString()
  whatsappAccountId: string;

  @IsString()
  templateId: string;

  @IsArray()
  contactIds: string[];

  @IsOptional()
  @IsDateString()
  scheduledAt?: string;
}
