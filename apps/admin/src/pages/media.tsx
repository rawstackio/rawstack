import { useState } from 'react';
import {
  IconExternalLink,
  IconFile,
  IconFileTypePdf,
  IconMovie,
  IconMusic,
  IconPhoto,
  IconPhotoOff,
  IconUser,
} from '@tabler/icons-react';
import { DeleteUploadButton } from '@/components/media/delete-upload-button';
import { RemoveAvatarButton } from '@/components/media/remove-avatar-button';
import Template from '@/components/layout/template';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { type MediaSource, useListAdminMedia } from '@/hooks/media/use-list-admin-media';
import MediaModel, { MediaAssetModel, type MediaType } from '@/lib/model/media-model';
import UserModel from '@/lib/model/user-model';
import { cn } from '@/lib/utils';

const sources: { value: MediaSource; label: string; description: string }[] = [
  { value: 'uploads', label: 'Uploads', description: 'Every file registered by your users, newest first.' },
  { value: 'avatars', label: 'Profile photos', description: 'The profile photo each user currently shows.' },
];

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

/** "PNG · 800 × 600" — the format and, for images, the size in pixels. */
function formatDetails(asset?: MediaAssetModel): string {
  const dimensions = asset?.dimensions ? `${asset.dimensions.width} × ${asset.dimensions.height}` : undefined;
  return [asset?.format, dimensions].filter(Boolean).join(' · ');
}

function FileTypeIcon({ type, asset, failed }: { type: MediaType; asset?: MediaAssetModel; failed: boolean }) {
  const props = { size: 20, 'aria-hidden': true } as const;
  if (type === 'image') return failed ? <IconPhotoOff {...props} /> : <IconPhoto {...props} />;
  if (type === 'video') return <IconMovie {...props} />;
  if (type === 'audio') return <IconMusic {...props} />;
  if (asset?.mimeType === 'application/pdf') return <IconFileTypePdf {...props} />;
  return <IconFile {...props} />;
}

function MediaThumbnail({ type, asset, round = false }: { type: MediaType; asset?: MediaAssetModel; round?: boolean }) {
  const [failed, setFailed] = useState(false);
  const shape = round ? 'rounded-full' : 'rounded-md';

  if (asset?.previewUrl && !failed) {
    return (
      <img
        className={cn('size-12 shrink-0 bg-muted object-cover', shape)}
        src={asset.previewUrl}
        width={48}
        height={48}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span
      className={cn('grid size-12 shrink-0 place-items-center bg-muted text-muted-foreground', shape)}
      title={failed ? 'Preview unavailable' : undefined}
    >
      {round ? <IconUser size={20} aria-hidden /> : <FileTypeIcon type={type} asset={asset} failed={failed} />}
    </span>
  );
}

function SizeCell({ asset }: { asset?: MediaAssetModel }) {
  return <TableCell className="hidden sm:table-cell">{asset ? formatFileSize(asset.fileSize) : '—'}</TableCell>;
}

function UploadedCell({ asset }: { asset?: MediaAssetModel }) {
  return (
    <TableCell className="hidden lg:table-cell">
      {asset ? (
        <time dateTime={asset.dateCreated.toISOString()}>{dateFormatter.format(asset.dateCreated.toDate())}</time>
      ) : (
        '—'
      )}
    </TableCell>
  );
}

function OpenLink({ asset, title }: { asset?: MediaAssetModel; title: string }) {
  if (!asset?.publicUrl) return <span className="text-xs text-muted-foreground">URL unavailable</span>;
  return (
    <Button asChild size="sm" variant="ghost">
      <a href={asset.publicUrl} target="_blank" rel="noreferrer" aria-label={`Open ${title} in a new tab`}>
        <span className="sr-only sm:not-sr-only">Open</span> <IconExternalLink size={16} aria-hidden />
      </a>
    </Button>
  );
}

function UploadRow({ media, asset, onDeleted }: { media: MediaModel; asset: MediaAssetModel; onDeleted: () => void }) {
  const details = formatDetails(asset);
  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-3">
          <MediaThumbnail type={media.type} asset={asset} />
          <div className="min-w-0">
            <p className="max-w-40 truncate font-medium sm:max-w-56" title={media.title}>
              {media.title}
            </p>
            <p className="text-xs text-muted-foreground">
              <span className="capitalize">{media.type}</span>
              {details && ` · ${details}`}
            </p>
            <p className="max-w-40 truncate text-xs text-muted-foreground md:hidden" title={media.owner}>
              {media.owner}
            </p>
            <p className="text-xs text-muted-foreground sm:hidden">{formatFileSize(asset.fileSize)}</p>
          </div>
        </div>
      </TableCell>
      <TableCell className="hidden md:table-cell">
        <p className="max-w-60 truncate" title={media.owner}>
          {media.owner}
        </p>
      </TableCell>
      <SizeCell asset={asset} />
      <UploadedCell asset={asset} />
      <TableCell className="text-right">
        <div className="flex items-center justify-end gap-1">
          <OpenLink asset={asset} title={media.title} />
          <DeleteUploadButton mediaId={media.id} assetId={asset.id} title={media.title} onDeleted={onDeleted} />
        </div>
      </TableCell>
    </TableRow>
  );
}

function AvatarRow({ user, onRemoved }: { user: UserModel; onRemoved: () => void }) {
  const asset = user.avatar?.primaryAsset;
  const details = formatDetails(asset);
  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-3">
          <MediaThumbnail type="image" asset={asset} round />
          <div className="min-w-0">
            <p className="max-w-40 truncate font-medium sm:max-w-72" title={user.email}>
              {user.email}
            </p>
            {details && <p className="text-xs text-muted-foreground">{details}</p>}
            <p className="text-xs text-muted-foreground sm:hidden">{asset ? formatFileSize(asset.fileSize) : '—'}</p>
          </div>
        </div>
      </TableCell>
      <SizeCell asset={asset} />
      <UploadedCell asset={asset} />
      <TableCell className="text-right">
        <div className="flex items-center justify-end gap-1">
          <OpenLink asset={asset} title="Profile photo" />
          <RemoveAvatarButton userId={user.id} email={user.email} onRemoved={onRemoved} />
        </div>
      </TableCell>
    </TableRow>
  );
}

function LoadingRows() {
  return (
    <div role="status" aria-label="Loading media" className="divide-y rounded-lg border">
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className="flex items-center gap-3 p-2">
          <Skeleton className="size-12" />
          <div className="grid flex-1 gap-2">
            <Skeleton className="h-4 w-40 max-w-full" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Media() {
  const [source, setSource] = useState<MediaSource>('uploads');
  const [page, setPage] = useState(1);
  const { data, isPending, isError, refetch } = useListAdminMedia(source, page);
  const isUploads = source === 'uploads';
  const current = sources.find(({ value }) => value === source)!;
  const stepBackIfEmptied = () => {
    const rowCount =
      data?.source === 'uploads'
        ? data.items.reduce((count, media) => count + media.assets.length, 0)
        : data?.items.length;
    if (rowCount === 1 && page > 1) setPage(page - 1);
  };

  return (
    <Template title="Media">
      <section className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-6 px-4 py-6 sm:px-8">
        <header className="grid gap-1">
          <h1 className="text-3xl">Media</h1>
          <p className="text-muted-foreground">
            {current.description}
            {!isUploads && data && !isError && (
              <>
                {' '}
                {data.totalItems} {data.totalItems === 1 ? 'user has' : 'users have'} a profile photo.
              </>
            )}
          </p>
        </header>

        <div role="group" aria-label="Media source" className="flex flex-wrap gap-2">
          {sources.map(({ value, label }) => (
            <Button
              key={value}
              variant={source === value ? 'secondary' : 'ghost'}
              aria-pressed={source === value}
              onClick={() => {
                setSource(value);
                setPage(1);
              }}
            >
              {label}
            </Button>
          ))}
        </div>

        {isPending && <LoadingRows />}
        {isError && (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border p-6">
            <p>Media could not be loaded.</p>
            <Button variant="outline" onClick={() => void refetch()}>
              Try again
            </Button>
          </div>
        )}

        {data && !isError && (
          <>
            {data.items.length === 0 ? (
              <p role="status" className="rounded-lg border p-6 text-sm text-muted-foreground">
                {data.totalItems > 0
                  ? 'There are no files on this page.'
                  : isUploads
                    ? 'No uploads yet.'
                    : 'No profile photos yet.'}
              </p>
            ) : (
              <div className="min-w-0 rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col">{isUploads ? 'File' : 'User'}</TableHead>
                      {isUploads && (
                        <TableHead scope="col" className="hidden md:table-cell">
                          Uploaded by
                        </TableHead>
                      )}
                      <TableHead scope="col" className="hidden sm:table-cell">
                        Size
                      </TableHead>
                      <TableHead scope="col" className="hidden lg:table-cell">
                        Uploaded
                      </TableHead>
                      <TableHead scope="col">
                        <span className="sr-only">File actions</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.source === 'uploads'
                      ? data.items.flatMap((media) =>
                          media.assets.map((asset) => (
                            <UploadRow key={asset.id} media={media} asset={asset} onDeleted={stepBackIfEmptied} />
                          )),
                        )
                      : data.items.map((user) => <AvatarRow key={user.id} user={user} onRemoved={stepBackIfEmptied} />)}
                  </TableBody>
                </Table>
              </div>
            )}

            {(data.totalPages > 1 || page > 1) && (
              <nav aria-label="Media pages" className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  Page {page} of {Math.max(page, data.totalPages)}
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= data.totalPages}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </Button>
                </div>
              </nav>
            )}
          </>
        )}
      </section>
    </Template>
  );
}
