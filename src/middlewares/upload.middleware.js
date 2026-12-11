import path from 'node:path';
import multer from 'multer';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ApiError } from '../utils/ApiError.js';

const MAX_CSV_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_SPREADSHEET_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_CSV_MIME_TYPES = new Set([
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
  'text/plain',
]);
const ALLOWED_SPREADSHEET_MIME_TYPES = new Set([
  ...ALLOWED_CSV_MIME_TYPES,
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/octet-stream',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_CSV_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const isCsvExt = ext === '.csv';
    const isAllowedMime = ALLOWED_CSV_MIME_TYPES.has(file.mimetype);

    if (!isCsvExt || !isAllowedMime) {
      return cb(
        new ApiError(
          HTTP_STATUS.BAD_REQUEST,
          'Only valid .csv files are permitted for import'
        )
      );
    }
    return cb(null, true);
  },
});

const uploadSpreadsheet = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_SPREADSHEET_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const isAllowedExt = ['.csv', '.xlsx', '.xls'].includes(ext);
    const isAllowedMime =
      !file.mimetype || ALLOWED_SPREADSHEET_MIME_TYPES.has(file.mimetype);

    if (!isAllowedExt || !isAllowedMime) {
      return cb(
        new ApiError(
          HTTP_STATUS.BAD_REQUEST,
          'Only valid .csv, .xlsx, or .xls files are permitted for import'
        )
      );
    }
    return cb(null, true);
  },
});

export const uploadSingleCsv = (fieldName = 'file') => (req, res, next) => {
  upload.single(fieldName)(req, res, (err) => {
    if (!err) {
      return next();
    }
    if (err instanceof ApiError) {
      return next(err);
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(
          new ApiError(
            HTTP_STATUS.BAD_REQUEST,
            'CSV file exceeds the maximum allowed size of 2 MB'
          )
        );
      }
      return next(new ApiError(HTTP_STATUS.BAD_REQUEST, err.message));
    }
    return next(err);
  });
};

export const uploadSingleSpreadsheet = (fieldName = 'file') => (req, res, next) => {
  uploadSpreadsheet.single(fieldName)(req, res, (err) => {
    if (!err) {
      return next();
    }
    if (err instanceof ApiError) {
      return next(err);
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(
          new ApiError(
            HTTP_STATUS.BAD_REQUEST,
            'Spreadsheet file exceeds the maximum allowed size of 5 MB'
          )
        );
      }
      return next(new ApiError(HTTP_STATUS.BAD_REQUEST, err.message));
    }
    return next(err);
  });
};
