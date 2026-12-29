import { z } from 'zod';
import { Controller, Delete, HttpCode, Param, Query, UseGuards } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { MediaStorageGuard } from '../media-storage.guard';
import { JwtGuard } from '~/common/infrastructure/security/guard/auth.guard';
import { DeleteMediaCommand } from '~/media/application/command/media/delete-media.command';

const DeleteMediaQuerySchema = z.object({ assetId: z.uuid().optional() });

@Controller('media/media')
export class DeleteMediaAction {
  constructor(private commandBus: CommandBus) {}

  @UseGuards(JwtGuard, MediaStorageGuard)
  @Delete(':mediaId')
  @HttpCode(204)
  async invoke(
    @Param('mediaId') id: string,
    @Query({ schema: DeleteMediaQuerySchema }) query: z.infer<typeof DeleteMediaQuerySchema>,
  ): Promise<void> {
    const command = new DeleteMediaCommand(id, query.assetId);
    await this.commandBus.execute(command);
  }
}
