import { CanActivate, Injectable } from '@nestjs/common';
import { MediaStorage } from '../persistence/aws-s3/media-storage';

@Injectable()
export class MediaStorageGuard implements CanActivate {
  constructor(private readonly storage: MediaStorage) {}

  canActivate(): boolean {
    this.storage.requireBucket();
    return true;
  }
}
