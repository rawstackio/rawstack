import { Body, Controller, Header, Post, UseGuards } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { MediaStorageGuard } from '../media-storage.guard';
import { JwtGuard } from '~/common/infrastructure/security/guard/auth.guard';
import { ItemResponseDtoInterface } from '~/common/application/query/dto/item-response-dto.interface';
import { CreateFileAccessCommand } from '~/media/application/command/file-access/create-file-access.command';
import { FileAccessDto } from '~/media/application/query/file-access/dto/file-access.dto';
import { CreateFileAccessRequest, CreateFileAccessRequestSchema } from './request/create-file-access.request';

@Controller('media/file-access')
export class CreateFileAccessAction {
  constructor(private readonly commandBus: CommandBus) {}

  @UseGuards(JwtGuard, MediaStorageGuard)
  @Header('Cache-Control', 'private, no-store')
  @Post()
  async invoke(
    @Body({ schema: CreateFileAccessRequestSchema }) dto: CreateFileAccessRequest,
  ): Promise<ItemResponseDtoInterface<FileAccessDto>> {
    const item = await this.commandBus.execute<CreateFileAccessCommand, FileAccessDto>(
      new CreateFileAccessCommand(dto),
    );
    return { item };
  }
}
