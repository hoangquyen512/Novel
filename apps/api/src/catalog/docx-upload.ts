import { fromBuffer } from 'file-type';
import { problem } from '../common/problem';
import { uploadRejection } from './chapter-import.rules';

export type UploadedDocx = { buffer: Buffer; originalname: string; size: number };

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export async function checkedDocx(file?: UploadedDocx): Promise<UploadedDocx> {
  if (!file?.buffer) {
    throw problem(400, 'VALIDATION_FAILED', 'Validation Failed', 'Chưa chọn file Word.', [
      { field: 'file', code: 'REQUIRED', message: 'Chưa chọn file Word.' },
    ]);
  }
  const rejection = uploadRejection({ byteLength: file.size || file.buffer.length, filename: file.originalname || '' });
  if (rejection) throw problem(rejection.status, rejection.code, rejection.code, rejection.message);
  const kind = await fromBuffer(file.buffer);
  if (kind?.ext === 'cfb') {
    throw problem(415, 'UNSUPPORTED_MEDIA', 'Unsupported Media', 'Chỉ nhận file .docx. File .doc cũ chưa được hỗ trợ.');
  }
  if (kind && kind.mime !== DOCX_MIME && kind.ext !== 'zip') {
    throw problem(415, 'UNSUPPORTED_MEDIA', 'Unsupported Media', 'Nội dung file không phải .docx.');
  }
  return file;
}
