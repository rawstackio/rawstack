import DeserializationException from '~/common/application/exception/deserialization.exception';
import { MediaDto } from '~/common/application/query/media/dto/media.dto';
import { objectToMediaDto } from '~/common/application/query/media/dto/media.dto-deserializer';

describe('objectToMediaDto', () => {
  const createdAt = new Date('2026-01-02T03:04:05.000Z');
  const asset = {
    id: 'asset',
    path: 'report.pdf',
    createdAt,
    fileSize: 512,
    mimeType: 'application/pdf',
    width: null,
    height: null,
  } as const;
  const media = new MediaDto('media', 'user', 'Report', 'document', [asset], createdAt, createdAt);

  it('accepts existing dates and nullable asset dimensions', () => {
    expect(objectToMediaDto(media)).toStrictEqual(media);
  });

  it.each([
    { type: 'unknown' },
    { createdAt: '2026-02-30T00:00:00Z' },
    { updatedAt: new Date(NaN) },
    { assets: [null] },
    { assets: [asset, { ...asset, mimeType: 'unknown' }] },
    { assets: [{ ...asset, createdAt: '2026-01-02' }] },
    { assets: [{ ...asset, fileSize: Infinity }] },
    { assets: [{ ...asset, width: '64' }] },
  ])('rejects invalid cached fields %j', (fields) => {
    expect(() => objectToMediaDto({ ...media, ...fields })).toThrow(DeserializationException);
  });
});
