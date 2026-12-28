import { CqrsModule } from '@nestjs/cqrs';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { AsyncLocalStorage } from 'async_hooks';
import { Global, Module } from '@nestjs/common';
import { JwtStrategy } from './infrastructure/security/strategy/jwt.strategy';
import { MediaDtoProvider } from './application/query/media/media.dto-provider';
import { UserDtoProvider } from './application/query/user/user.dto-provider';
import { MediaModule } from '~/media/media.module';
import { UserModule } from '~/user/user.module';
import { PrismaService } from './infrastructure/persistence/prisma/prisma.service';
import RedisCacheHandler from './infrastructure/cache/redis/redis.cache-handler';
import { EventBusAdaptor, ExternalEventBus } from './infrastructure/event/external.event-bus';
import { EventBridgeAdaptor } from './infrastructure/event/adaptor/event-bridge.adaptor';
import { LoggedInUserProvider } from './infrastructure/security/provider/logged-in-user.provider';
import { RequestIdProvider } from './infrastructure/logging/request-id-provider';
import { Encoder } from '~/common/infrastructure/jwt/encoder';
import { NestJwtTokenVerifier } from '~/common/infrastructure/security/jwt/NestJwtTokenVerifier';
import { InMemoryAdaptor } from '~/common/infrastructure/event/adaptor/in-memory.adaptor';
import { AsyncContextCommandBus } from './infrastructure/cqrs/async-context-command-bus';
import { HealthController } from './infrastructure/controller/health.controller';

export const isTestEnvironment = () => {
  return process.env.NODE_ENV === 'test';
};

@Global()
@Module({
  controllers: [HealthController],
  providers: [
    {
      provide: 'JWT_SECRET',
      useFactory: (configService: ConfigService) => configService.get<string>('JWT_SECRET'),
      inject: [ConfigService],
    },
    {
      provide: 'CacheHandlerInterface',
      //useClass: isTestEnvironment() ? InMemoryCacheHandler : RedisCacheHandler,
      useClass: RedisCacheHandler,
    },
    RequestIdProvider,
    Encoder,
    LoggedInUserProvider,
    PrismaService,
    JwtStrategy,
    MediaDtoProvider,
    UserDtoProvider,
    EventBridgeAdaptor,
    InMemoryAdaptor,
    {
      provide: 'EventBusAdaptors',
      useFactory: (...adaptor: EventBusAdaptor[]) => adaptor,
      inject: isTestEnvironment() ? [InMemoryAdaptor] : [EventBridgeAdaptor],
    },
    ExternalEventBus,
    {
      provide: 'CacheHandlerInterface',
      useClass: RedisCacheHandler,
    },
    {
      provide: AsyncLocalStorage,
      useValue: new AsyncLocalStorage(),
    },
    {
      provide: 'TokenVerifierInterface',
      useClass: NestJwtTokenVerifier,
    },
    AsyncContextCommandBus,
  ],
  imports: [CqrsModule, UserModule, MediaModule, JwtModule.register({})],
  exports: [
    'JWT_SECRET',
    AsyncLocalStorage,
    'CacheHandlerInterface',
    'TokenVerifierInterface',
    LoggedInUserProvider,
    RequestIdProvider,
    MediaDtoProvider,
    UserDtoProvider,
    PrismaService,
    Encoder,
    AsyncContextCommandBus,
  ],
})
export class CommonModule {}
