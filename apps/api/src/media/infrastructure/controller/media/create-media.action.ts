import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { CreateMediaRequest, CreateMediaRequestSchema } from './request/create-media.request';
import { MediaStorageGuard } from '../media-storage.guard';
import { JwtGuard } from '~/common/infrastructure/security/guard/auth.guard';
import { GetMediaQuery } from '~/media/application/query/media/get-media.query';
import { MediaResponseDto } from '~/media/application/query/media/dto/media.response-dto';
import { CreateMediaCommand } from '~/media/application/command/media/create-media.command';

@Controller('media/media')
export class CreateMediaAction {
  constructor(
    private commandBus: CommandBus,
    private queryBus: QueryBus,
  ) {}

  @UseGuards(JwtGuard, MediaStorageGuard)
  @Post()
  async invoke(@Body({ schema: CreateMediaRequestSchema }) dto: CreateMediaRequest): Promise<MediaResponseDto> {
    const id = dto.id ?? randomUUID();

    const command = CreateMediaCommand.fromRequest(id, dto);
    await this.commandBus.execute(command);

    const query = new GetMediaQuery(id);
    return await this.queryBus.execute(query);
  }
}
