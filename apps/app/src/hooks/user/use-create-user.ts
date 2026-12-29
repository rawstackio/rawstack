import { useMutation, useQueryClient } from '@tanstack/react-query';
import Api from '../../lib/api/Api';
import UserModel from '../../lib/model/UserModel';
import type { UseMutationWithCallbacksOptions } from '../use-mutation-with-callbacks';

interface CreateUserParams {
  email: string;
}

export function useCreateUser(options?: UseMutationWithCallbacksOptions<CreateUserParams>) {
  const queryClient = useQueryClient();

  const { mutate, data, isPending } = useMutation({
    mutationFn: async (data: CreateUserParams) => {
      const response = await Api.user.createUser({
        email: data.email,
      });

      return UserModel.createFromApiUser(response.data.item, response.data.included);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      options?.onSuccess?.(variables);
    },
    onError: (error) => {
      options?.onError?.(error);
    },
  });

  return { createUser: mutate, createdUser: data, isBusy: isPending };
}
