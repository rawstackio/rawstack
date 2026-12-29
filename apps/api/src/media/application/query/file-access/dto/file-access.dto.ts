export interface FileAccessDto {
  id: string;
  url: string;
  access: 'upload' | 'download';
  path: string;
  expiresIn: number | null;
  headers: Record<string, string>;
}
