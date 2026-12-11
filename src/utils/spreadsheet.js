import path from 'node:path';
import * as XLSX from 'xlsx';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ApiError } from './ApiError.js';
import { parseCsvText } from './csv.js';

const normalizeRowObject = (rawRow, rowNumber) => {
  const normalized = { __rowNumber: rowNumber };
  Object.entries(rawRow || {}).forEach(([key, value]) => {
    const cleanKey = String(key || '').trim();
    if (!cleanKey) return;
    const textValue = value === null || value === undefined ? '' : String(value).trim();
    normalized[cleanKey] = textValue;
    const camelCompact = cleanKey.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (camelCompact && !(camelCompact in normalized)) {
      normalized[camelCompact] = textValue;
    }
  });
  return normalized;
};

/**
 * Parses a CSV, XLSX, or XLS buffer into an array of row objects with `__rowNumber`.
 */
export const parseSpreadsheetBuffer = ({ buffer, originalName = 'upload.csv' }) => {
  if (!buffer || buffer.length === 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Uploaded spreadsheet file is empty');
  }

  const ext = path.extname(originalName).toLowerCase();
  if (ext === '.xlsx' || ext === '.xls') {
    let workbook;
    try {
      workbook = XLSX.read(buffer, { type: 'buffer', cellDates: false });
    } catch {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Unable to read Excel workbook. Ensure the file is a valid .xlsx or .xls file.'
      );
    }

    const firstSheetName = workbook.SheetNames?.[0];
    if (!firstSheetName) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Excel workbook contains no sheets');
    }
    const worksheet = workbook.Sheets[firstSheetName];
    const sheetRows = XLSX.utils.sheet_to_json(worksheet, {
      defval: '',
      raw: false,
      blankrows: false,
    });
    return sheetRows.map((row, index) => normalizeRowObject(row, index + 2));
  }

  const csvRows = parseCsvText(buffer.toString('utf8'));
  return csvRows.map((row) => normalizeRowObject(row, row.__rowNumber));
};

export const pickRowField = (row, ...candidates) => {
  for (const candidate of candidates) {
    if (row[candidate] !== undefined && row[candidate] !== '') {
      return String(row[candidate]).trim();
    }
    const compact = candidate.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (row[compact] !== undefined && row[compact] !== '') {
      return String(row[compact]).trim();
    }
  }
  return '';
};
