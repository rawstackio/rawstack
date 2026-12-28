import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { GetMediaQuery } from '~/media/application/query/media/get-media.query';
import { MediaResponseDto } from '~/media/application/query/media/dto/media.response-dto';
import { MediaStorageGuard } from '../media-storage.guard';
import { JwtGuard } from '~/common/infrastructure/security/guard/auth.guard';

@Controller('media/media')
export class GetMediaAction {
  constructor(private queryBus: QueryBus) {}

  @UseGuards(JwtGuard, MediaStorageGuard)
  @Get(':mediaId')
  async invoke(@Param('mediaId') id: string): Promise<MediaResponseDto> {
    const query = new GetMediaQuery(id);
    return await this.queryBus.execute(query);
  }
}
