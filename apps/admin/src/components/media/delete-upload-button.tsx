import { IconTrash } from '@tabler/icons-react';
import { toast } from 'sonner';
import { ConfirmActionButton } from '@/components/media/confirm-action-button';
import { useDeleteAdminMediaAsset } from '@/hooks/media/use-delete-admin-media-asset';

interface Props {
  mediaId: string;
  assetId: string;
  title: string;
  onDeleted: () => void;
}

export function DeleteUploadButton({ mediaId, assetId, title, onDeleted }: Props) {
  const { mutateAsync, reset, isPending, isError } = useDeleteAdminMediaAsset(() => {
    onDeleted();
    toast.success('File deleted');
  });

  return (
    <ConfirmActionButton
      triggerLabel="Delete"
      triggerAriaLabel={`Delete ${title}`}
      icon={<IconTrash size={16} aria-hidden />}
      title="Delete file?"
      description={
        <>
          <p>“{title}” will be removed from the media library. Existing public links will still work.</p>
          <p>If it is someone’s current profile photo, it will no longer show on their account.</p>
        </>
      }
      confirmLabel="Delete file"
      pendingLabel="Deleting…"
      errorMessage="The file could not be deleted. Try again."
      isPending={isPending}
      isError={isError}
      reset={reset}
      onConfirm={() => mutateAsync({ mediaId, assetId })}
    />
  );
}
