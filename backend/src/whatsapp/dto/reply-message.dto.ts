import { IsString, MinLength } from 'class-validator';

export class ReplyMessageDto {
  @IsString()
  contactId: string;

  @IsString()
  @MinLength(1)
  text: string;
}
