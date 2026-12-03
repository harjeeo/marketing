import { IsArray, IsIn, IsOptional, IsString, MinLength } from 'class-validator';

export class CreateTemplateDto {
  @IsString()
  whatsappAccountId: string;

  @IsString()
  @MinLength(1)
  name: string;

  @IsOptional()
  @IsString()
  language?: string;

  @IsIn(['MARKETING', 'UTILITY', 'AUTHENTICATION'])
  category: string;

  @IsOptional()
  @IsIn(['NONE', 'TEXT', 'IMAGE'])
  headerType?: 'NONE' | 'TEXT' | 'IMAGE';

  @IsOptional()
  @IsString()
  headerText?: string;

  @IsOptional()
  @IsString()
  headerImageHandle?: string;

  @IsString()
  @MinLength(1)
  bodyText: string;

  @IsOptional()
  @IsArray()
  variables?: string[];
}
