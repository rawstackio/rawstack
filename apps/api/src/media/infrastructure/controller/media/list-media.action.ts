import { MediaStorageGuard } from '../media-storage.guard';
import { JwtGuard } from '~/common/infrastructure/security/guard/auth.guard';
import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { ListMediaQuery } from '~/media/application/query/media/list-media.query';
import {
  ListMediaQueryParamsDto,
  ListMediaQueryParamsSchema,
} from '~/media/infrastructure/controller/media/request/list-media-query-params.request';
import { MediaCollectionResponseDto } from '~/media/application/query/media/dto/media-collection.response.dto';

@Controller('media/media')
export class ListMediaAction {
  constructor(private queryBus: QueryBus) {}

  @UseGuards(JwtGuard, MediaStorageGuard)
  @Get()
  async invoke(
    @Query({ schema: ListMediaQueryParamsSchema }) query: ListMediaQueryParamsDto,
  ): Promise<MediaCollectionResponseDto> {
    const listQuery = new ListMediaQuery(query.page, query.perPage, query.scope);

    return await this.queryBus.execute(listQuery);
  }
}
