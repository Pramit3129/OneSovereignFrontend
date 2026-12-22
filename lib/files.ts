// The files a case takes. Same limits as the backend.

const MAX_FILES = 20;
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ACCEPTED_TYPES = ["application/pdf", "image/png", "image/jpeg"];
export const ACCEPT_ATTRIBUTE = ".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg";

// The message to show when the files cannot be uploaded, or null when they can.
export function checkFiles(files: File[]): string | null {
  if (files.length > MAX_FILES) return `You can upload at most ${MAX_FILES} files at once.`;
  for (const file of files) {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      return `Only PDF, PNG and JPEG files are supported: ${file.name}`;
    }
    if (file.size > MAX_FILE_BYTES) return `${file.name} is larger than 20 MB.`;
  }
  return null;
}

export function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}
