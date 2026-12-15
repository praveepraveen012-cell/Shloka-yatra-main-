export const VALID_DIVISIONS = ['KAILASH', 'NEW_YATRAS', 'RETREATS'];

/**
 * Validates and normalizes a division identifier.
 * Throws an error with statusCode 400 if an invalid non-empty division is supplied.
 */
export function resolveDivision(req, defaultDivision = 'KAILASH') {
  const raw = req?.query?.division || req?.headers?.['x-admin-division'] || req?.body?.division;
  if (!raw || String(raw).trim() === '') {
    return defaultDivision;
  }
  const normalized = String(raw).trim().toUpperCase();
  if (!VALID_DIVISIONS.includes(normalized)) {
    const err = new Error(`Invalid division "${raw}". Allowed divisions: ${VALID_DIVISIONS.join(', ')}`);
    err.statusCode = 400;
    throw err;
  }
  return normalized;
}

/**
 * Returns the explicit division requested in query/header, or null if none was specified.
 */
export function getRequestedDivision(req) {
  const raw = req?.query?.division || req?.headers?.['x-admin-division'];
  if (!raw || String(raw).trim() === '') return null;
  const normalized = String(raw).trim().toUpperCase();
  if (!VALID_DIVISIONS.includes(normalized)) {
    const err = new Error(`Invalid division "${raw}". Allowed divisions: ${VALID_DIVISIONS.join(', ')}`);
    err.statusCode = 400;
    throw err;
  }
  return normalized;
}
