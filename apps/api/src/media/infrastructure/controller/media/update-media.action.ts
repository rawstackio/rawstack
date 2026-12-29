import { Body, Controller, Param, Patch, UseGuards } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UpdateMediaRequest, UpdateMediaRequestSchema } from './request/update-media.request';
import { GetMediaQuery } from '~/media/application/query/media/get-media.query';
import { MediaResponseDto } from '~/media/application/query/media/dto/media.response-dto';
import { MediaStorageGuard } from '../media-storage.guard';
import { JwtGuard } from '~/common/infrastructure/security/guard/auth.guard';
import { UpdateMediaCommand } from '~/media/application/command/media/update-media.command';

@Controller('media/media')
export class UpdateMediaAction {
  constructor(
    private commandBus: CommandBus,
    private queryBus: QueryBus,
  ) {}

  @UseGuards(JwtGuard, MediaStorageGuard)
  @Patch(':mediaId')
  async invoke(
    @Param('mediaId') id: string,
    @Body({ schema: UpdateMediaRequestSchema }) requestDto: UpdateMediaRequest,
  ): Promise<MediaResponseDto> {
    const command = new UpdateMediaCommand(id, requestDto.title);
    await this.commandBus.execute(command);

    const query = new GetMediaQuery(id);
    return await this.queryBus.execute(query);
  }
}
