import { Logger } from '@nestjs/common';
import * as dayjs from 'dayjs';
import DeserializationException from '~/common/application/exception/deserialization.exception';
import { MediaDto } from '~/common/application/query/media/dto/media.dto';
import { objectToMediaDto } from '~/common/application/query/media/dto/media.dto-deserializer';
import { MediaDtoProvider } from '~/common/application/query/media/media.dto-provider';
import { CacheHandlerInterface } from '~/common/domain/cache-handler.interface';
import { Id } from '~/common/domain/model/value-object/id';
import { MediaModel } from '~/media/domain/model/media/media.model';
import { MediaRepositoryInterface } from '~/media/domain/model/media/media.repository-interface';

function createMedia() {
  return MediaModel.create(dayjs(), Id.create(), 'Photo', Id.create(), {
    id: Id.create(),
    path: 'photo.png',
    fileSize: 512,
    mimeType: 'image/png',
    dimensions: { width: 64, height: 48 },
  });
}

describe('MediaDtoProvider', () => {
  let cache: jest.Mocked<CacheHandlerInterface>;
  let repository: jest.Mocked<MediaRepositoryInterface>;
  let provider: MediaDtoProvider;

  beforeEach(() => {
    cache = { get: jest.fn(), getMany: jest.fn(), set: jest.fn() } as unknown as jest.Mocked<CacheHandlerInterface>;
    repository = {
      findById: jest.fn(),
      findByIds: jest.fn(),
      listIds: jest.fn(),
    } as unknown as jest.Mocked<MediaRepositoryInterface>;
    provider = new MediaDtoProvider(repository, cache);
  });

  afterEach(() => jest.restoreAllMocks());

  it('restores the DTO and asset dates from a Redis hit without querying the repository', async () => {
    const { dto } = createMedia();
    const cached: object = JSON.parse(JSON.stringify(dto));
    cache.get.mockImplementation(async (_id, _name, _version, transform) => (transform ? transform(cached) : cached));

    const result = await provider.getById(dto.id);
    expect(result).toStrictEqual(dto);
    expect(cache.get).toHaveBeenCalledWith(dto.id, MediaDto.name, dto.getVersion(), objectToMediaDto);
    expect(repository.findById).not.toHaveBeenCalled();
    expect(cache.set).not.toHaveBeenCalled();
  });

  it('loads and caches a missing DTO', async () => {
    const media = createMedia();
    cache.get.mockResolvedValue(null);
    repository.findById.mockResolvedValue(media);

    await expect(provider.getById(media.id.toString())).resolves.toEqual(media.dto);
    expect(repository.findById).toHaveBeenCalledWith(media.id);
    expect(cache.set).toHaveBeenCalledWith(media.dto);
  });

  it('logs and replaces stale entries with invalid asset data', async () => {
    const media = createMedia();
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const stale = { ...media.dto, assets: [{}] };
    cache.get.mockImplementation(async (_id, _name, _version, transform) => (transform ? transform(stale) : stale));
    repository.findById.mockResolvedValue(media);

    await expect(provider.getById(media.id.toString())).resolves.toEqual(media.dto);
    expect(log).toHaveBeenCalledWith(expect.any(DeserializationException));
    expect(cache.set).toHaveBeenCalledWith(media.dto);
  });

  it('propagates Redis errors without querying the repository', async () => {
    const error = new Error('Connection failed');
    cache.get.mockRejectedValue(error);

    await expect(provider.getById(Id.create().toString())).rejects.toBe(error);
    expect(repository.findById).not.toHaveBeenCalled();
  });

  it('fetches only distinct misses and preserves order and duplicates while skipping absent media', async () => {
    const first = createMedia();
    const second = createMedia();
    const third = createMedia();
    const absent = Id.create();
    cache.getMany.mockResolvedValue([null, second.dto, null, null]);
    repository.findByIds.mockResolvedValue([third, first]);

    const ids = [first.id, second.id, absent, first.id, third.id].map(String);
    await expect(provider.getByIds(ids)).resolves.toEqual([first.dto, second.dto, first.dto, third.dto]);
    expect(repository.findByIds).toHaveBeenCalledWith([first.id, absent, third.id]);
    expect(cache.set).toHaveBeenCalledTimes(2);
    expect(cache.set).toHaveBeenCalledWith(first.dto);
    expect(cache.set).toHaveBeenCalledWith(third.dto);
  });

  it('uses the owner-scoped page of IDs for a single batch cache read', async () => {
    const media = createMedia();
    const ids = [media.id.toString()];
    repository.listIds.mockResolvedValue(ids);
    cache.getMany.mockResolvedValue([media.dto]);

    await expect(provider.list(2, 10, media.userId)).resolves.toEqual([media.dto]);
    expect(repository.listIds).toHaveBeenCalledWith(2, 10, media.userId);
    expect(cache.getMany).toHaveBeenCalledWith(ids, MediaDto.name, MediaDto.version, objectToMediaDto);
    expect(repository.findByIds).not.toHaveBeenCalled();
    expect(cache.set).not.toHaveBeenCalled();
  });

  it('skips cache and database reads for an empty batch', async () => {
    await expect(provider.getByIds([])).resolves.toEqual([]);
    expect(cache.getMany).not.toHaveBeenCalled();
    expect(repository.findByIds).not.toHaveBeenCalled();
  });
});
