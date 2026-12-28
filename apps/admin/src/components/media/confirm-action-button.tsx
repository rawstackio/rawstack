import { type ReactNode, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Button } from '@/components/ui/button';

interface Props {
  /** Visible trigger text; hidden on small screens where only the icon shows. */
  triggerLabel: string;
  triggerAriaLabel: string;
  icon: ReactNode;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  pendingLabel: string;
  errorMessage: string;
  isPending: boolean;
  isError: boolean;
  reset: () => void;
  /** Runs the action. The dialog closes when it resolves and stays open (showing the error) when it rejects. */
  onConfirm: () => Promise<unknown>;
}

export function ConfirmActionButton({
  triggerLabel,
  triggerAriaLabel,
  icon,
  title,
  description,
  confirmLabel,
  pendingLabel,
  errorMessage,
  isPending,
  isError,
  reset,
  onConfirm,
}: Props) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (isPending) return;
        reset();
        setOpen(nextOpen);
      }}
    >
      <Dialog.Trigger asChild>
        <Button type="button" size="sm" variant="ghost" aria-label={triggerAriaLabel}>
          <span className="sr-only sm:not-sr-only">{triggerLabel}</span> {icon}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <Dialog.Content
          role="alertdialog"
          className="fixed top-1/2 left-1/2 z-50 grid w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-4 rounded-lg border bg-background p-6 shadow-lg"
        >
          <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
          <Dialog.Description asChild>
            <div className="grid gap-2 text-sm text-muted-foreground">{description}</div>
          </Dialog.Description>
          {isError && (
            <p role="alert" className="text-sm text-destructive">
              {errorMessage}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Dialog.Close asChild>
              <Button type="button" variant="outline" disabled={isPending}>
                Cancel
              </Button>
            </Dialog.Close>
            <Button
              type="button"
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                onConfirm().then(
                  () => setOpen(false),
                  () => {},
                )
              }
            >
              {isPending ? pendingLabel : confirmLabel}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
