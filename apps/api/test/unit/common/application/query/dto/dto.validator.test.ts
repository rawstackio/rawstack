import DeserializationException from '~/common/application/exception/deserialization.exception';
import { DtoValidator } from '~/common/application/query/dto/dto.validator';

describe('DtoValidator', () => {
  const validator = new DtoValidator('SampleDto');

  it('accepts empty arrays and preserves string order', () => {
    expect(validator.stringArray([])).toEqual([]);
    expect(validator.stringArray(['b', 'a'])).toEqual(['b', 'a']);
  });

  it('rejects non-arrays and non-string elements', () => {
    expect(() => validator.stringArray('a')).toThrow(DeserializationException);
    expect(() => validator.stringArray(['a', 1])).toThrow(DeserializationException);
  });

  it('restores ISO timestamps and accepts existing dates', () => {
    const date = new Date('2024-02-29T12:34:56.789Z');
    expect(validator.date(date.toISOString())).toEqual(date);
    expect(validator.date(date)).toEqual(date);
  });

  it.each(['2023-02-29T12:00:00Z', '2024-01-01', '2024-01-01T24:00:00Z', new Date(NaN), null, 0])(
    'rejects invalid dates such as %s',
    (value) => {
      expect(() => validator.date(value)).toThrow(DeserializationException);
    },
  );

  it('reports the target DTO when a field fails validation', () => {
    expect(() => validator.string(123)).toThrow('The provided object cannot be converted to a SampleDto');
  });

  it('rejects mismatched field types without coercion', () => {
    expect(() => validator.record([])).toThrow(DeserializationException);
    expect(() => validator.array({})).toThrow(DeserializationException);
    expect(() => validator.oneOf('1', ['one', 'two'])).toThrow(DeserializationException);
    expect(() => validator.finiteNumber('1')).toThrow(DeserializationException);
    expect(() => validator.nullableNumber(undefined)).toThrow(DeserializationException);
  });
});
