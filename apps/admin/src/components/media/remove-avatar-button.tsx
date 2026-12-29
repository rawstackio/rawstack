import { IconUserMinus } from '@tabler/icons-react';
import { toast } from 'sonner';
import { ConfirmActionButton } from '@/components/media/confirm-action-button';
import { useRemoveUserAvatar } from '@/hooks/media/use-remove-user-avatar';

interface Props {
  userId: string;
  email: string;
  onRemoved?: () => void;
}

export function RemoveAvatarButton({ userId, email, onRemoved }: Props) {
  const { mutateAsync, reset, isPending, isError } = useRemoveUserAvatar(() => {
    onRemoved?.();
    toast.success('Profile photo removed');
  });

  return (
    <ConfirmActionButton
      triggerLabel="Remove"
      triggerAriaLabel={`Remove profile photo for ${email}`}
      icon={<IconUserMinus size={16} aria-hidden />}
      title="Remove profile photo?"
      description={
        <p>
          {email} will go back to showing their initials. The image stays in the media library under Uploads, and they
          can upload a new photo at any time.
        </p>
      }
      confirmLabel="Remove photo"
      pendingLabel="Removing…"
      errorMessage="The profile photo could not be removed. Try again."
      isPending={isPending}
      isError={isError}
      reset={reset}
      onConfirm={() => mutateAsync(userId)}
    />
  );
}
