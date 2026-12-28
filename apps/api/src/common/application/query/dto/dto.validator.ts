import DeserializationException from '~/common/application/exception/deserialization.exception';

const isoDateTime = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?Z$/;

export class DtoValidator {
  constructor(private readonly dtoName: string) {}

  private invalid(): never {
    throw new DeserializationException(`The provided object cannot be converted to a ${this.dtoName}`);
  }

  record(value: unknown): Record<string, unknown> {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) this.invalid();
    return value as Record<string, unknown>;
  }

  array(value: unknown): unknown[] {
    if (!Array.isArray(value)) this.invalid();
    return value;
  }

  string(value: unknown): string {
    if (typeof value !== 'string') this.invalid();
    return value;
  }

  stringArray(value: unknown): string[] {
    return this.array(value).map((item) => this.string(item));
  }

  optionalString(value: unknown): string | undefined {
    return value === undefined ? undefined : this.string(value);
  }

  nullableString(value: unknown): string | null {
    return value === null ? null : this.string(value);
  }

  oneOf<T extends string>(value: unknown, allowed: readonly T[]): T {
    for (const option of allowed) {
      if (value === option) return option;
    }
    this.invalid();
  }

  finiteNumber(value: unknown): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) this.invalid();
    return value;
  }

  nullableNumber(value: unknown): number | null {
    return value === null ? null : this.finiteNumber(value);
  }

  date(value: unknown): Date {
    if (value instanceof Date && Number.isFinite(value.getTime())) return value;

    if (typeof value === 'string' && isoDateTime.test(value)) {
      const date = new Date(value);
      // Date normalizes impossible days such as February 30 into the next month.
      if (date.getUTCDate() === Number(value.slice(8, 10))) return date;
    }

    this.invalid();
  }
}
