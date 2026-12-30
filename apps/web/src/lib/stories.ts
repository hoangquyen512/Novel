export const STATUS_OPTIONS = [
  { value: 'draft', label: 'Nháp' },
  { value: 'ongoing', label: 'Đang ra' },
  { value: 'completed', label: 'Hoàn thành' },
  { value: 'hiatus', label: 'Tạm ngưng' },
] as const;

export const VISIBILITY_OPTIONS = [
  { value: 'private', label: 'Riêng tư — chỉ mình bạn' },
  { value: 'unlisted', label: 'Chỉ link — không hiện ở khám phá' },
  { value: 'public', label: 'Công khai — hiện ở khám phá' },
  { value: 'hidden', label: 'Ẩn — giữ chương, giấu khỏi công khai' },
] as const;

export const DOWNLOAD_OPTIONS = [
  { value: 'none', label: 'Không cho tải' },
  { value: 'followers', label: 'Chỉ người theo dõi' },
  { value: 'public', label: 'Cho tất cả' },
] as const;

export const LICENSE_OPTIONS = [
  { value: 'all_rights_reserved', label: 'Bảo lưu mọi quyền' },
  { value: 'cc_by', label: 'Creative Commons BY' },
  { value: 'cc_by_nc', label: 'Creative Commons BY-NC' },
  { value: 'cc_by_sa', label: 'Creative Commons BY-SA' },
] as const;

export async function cropCoverFile(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const target = 2 / 3;
  const ratio = bitmap.width / bitmap.height;
  let sx = 0;
  let sy = 0;
  let sw = bitmap.width;
  let sh = bitmap.height;
  if (ratio > target) {
    sw = bitmap.height * target;
    sx = (bitmap.width - sw) / 2;
  } else {
    sh = bitmap.width / target;
    sy = (bitmap.height - sh) / 2;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 900;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không tạo được vùng cắt ảnh.');
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, 600, 900);
  bitmap.close?.();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
  if (!blob) throw new Error('Không xuất được ảnh bìa.');
  return blob;
}
