import type { CreateFileAccessRequest } from '~/media/infrastructure/controller/file-access/request/create-file-access.request';

export class CreateFileAccessCommand {
  constructor(public readonly request: CreateFileAccessRequest) {}
}
