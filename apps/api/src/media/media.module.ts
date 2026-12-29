import { MediaStorage } from '~/media/infrastructure/persistence/aws-s3/media-storage';
import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { MediaRepositoryPrisma } from '~/media/infrastructure/persistence/prisma/media/media-repository-prisma';
import { CreateMediaAction } from '~/media/infrastructure/controller/media/create-media.action';
import { GetMediaAction } from '~/media/infrastructure/controller/media/get-media.action';
import { UpdateMediaAction } from '~/media/infrastructure/controller/media/update-media.action';
import { DeleteMediaAction } from '~/media/infrastructure/controller/media/delete-media.action';
import { ListMediaAction } from '~/media/infrastructure/controller/media/list-media.action';
import { DeleteMediaService } from '~/media/domain/service/media/delete-media.service';
import { MediaRepositoryInterface } from '~/media/domain/model/media/media.repository-interface';
import { CreateMediaService } from '~/media/domain/service/media/create-media.service';
import { UpdateMediaService } from '~/media/domain/service/media/update-media.service';
import { GetMediaQueryHandler } from '~/media/application/query/media/get-media.query-handler';
import { ListMediaQueryHandler } from '~/media/application/query/media/list-media.query-handler';
import { MediaResponseBuilder } from '~/media/application/query/media/dto/media.response-builder';
import { MediaCollectionResponseBuilder } from '~/media/application/query/media/dto/media-collection.response-builder';
import { CreateMediaCommandHandler } from '~/media/application/command/media/create-media.command-handler';
import { UpdateMediaCommandHandler } from '~/media/application/command/media/update-media.command-handler';
import { DeleteMediaCommandHandler } from '~/media/application/command/media/delete-media.command-handler';
import { CreateFileAccessAction } from '~/media/infrastructure/controller/file-access/create-file-access.action';
import { CreateFileAccessCommandHandler } from '~/media/application/command/file-access/create-file-access.command-handler';

const queryHandlers = [GetMediaQueryHandler, ListMediaQueryHandler];

const commandHandlers = [
  CreateMediaCommandHandler,
  DeleteMediaCommandHandler,
  UpdateMediaCommandHandler,
  CreateFileAccessCommandHandler,
];

const controllers = [
  CreateMediaAction,
  GetMediaAction,
  UpdateMediaAction,
  DeleteMediaAction,
  ListMediaAction,
  CreateFileAccessAction,
];

@Module({
  imports: [CqrsModule],
  controllers,
  providers: [
    ...commandHandlers,
    ...queryHandlers,
    MediaStorage,
    {
      provide: 'MediaRepositoryInterface',
      useClass: MediaRepositoryPrisma,
    },
    // Domain services need a little special treatment to define them without
    // using nestjs decorators
    {
      provide: CreateMediaService,
      useFactory: (repo: MediaRepositoryInterface) => new CreateMediaService(repo),
      inject: ['MediaRepositoryInterface'],
    },
    {
      provide: UpdateMediaService,
      useFactory: (repo: MediaRepositoryInterface) => new UpdateMediaService(repo),
      inject: ['MediaRepositoryInterface'],
    },
    {
      provide: DeleteMediaService,
      useFactory: (repo: MediaRepositoryInterface) => new DeleteMediaService(repo),
      inject: ['MediaRepositoryInterface'],
    },
    MediaResponseBuilder,
    MediaCollectionResponseBuilder,
  ],
  exports: ['MediaRepositoryInterface'],
})
export class MediaModule {}
