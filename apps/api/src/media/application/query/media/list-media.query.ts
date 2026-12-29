export class ListMediaQuery {
  constructor(
    public readonly page?: number,
    public readonly perPage?: number,
    public readonly scope: 'mine' | 'all' = 'mine',
  ) {}
}
