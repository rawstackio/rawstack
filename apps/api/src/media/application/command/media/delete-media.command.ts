export class DeleteMediaCommand {
  constructor(
    public readonly id: string,
    public readonly assetId?: string,
  ) {}
}
