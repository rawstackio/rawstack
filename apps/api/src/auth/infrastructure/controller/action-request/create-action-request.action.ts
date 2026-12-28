import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import {
  CreateActionRequestRequest,
  CreateTokenActionRequestRequestSchema,
} from '~/auth/infrastructure/controller/action-request/request/create-action-request.request';
import { CreateActionRequestCommand } from '~/auth/application/command/action-request/create-action-request.command';
import { GetActionRequestQuery } from '~/auth/application/query/action-request/get-action-request.query';
import { ItemResponseDtoInterface } from '~/common/application/query/dto/item-response-dto.interface';
import { ActionRequestResponseDto } from '~/auth/application/query/action-request/dto/action-request.response-dto';
import { RequestId } from '~/common/infrastructure/security/decorator/request-id.decorator';

@Controller('auth')
export class CreateActionRequestAction {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Post('action-requests')
  @HttpCode(202)
  async invoke(
    @Body({ schema: CreateTokenActionRequestRequestSchema }) request: CreateActionRequestRequest,
    @RequestId() requestId: string,
  ): Promise<ItemResponseDtoInterface<ActionRequestResponseDto>> {
    const command = new CreateActionRequestCommand(requestId, request.token);
    await this.commandBus.execute(command);

    const query = new GetActionRequestQuery(requestId);
    return await this.queryBus.execute(query);
  }
}
