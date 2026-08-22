import { IsString, MinLength } from 'class-validator';

export class CreateWhatsappAccountDto {
  @IsString()
  @MinLength(1)
  displayName: string;

  @IsString()
  @MinLength(5)
  phoneNumber: string;

  @IsString()
  @MinLength(1)
  phoneNumberId: string;

  @IsString()
  @MinLength(1)
  wabaId: string;

  @IsString()
  @MinLength(1)
  accessToken: string;
}
