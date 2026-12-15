/**
 * Authoritative Booking ID Generator for Shloka Yatra 2027
 * Format: SY2027<OptionCode><BatchCode><Seq3>
 * Example: SY202712001 (SY + 2027 + Option 1 + Batch 2 + 001)
 */

const ROUTE_CODE_TO_OPTION = {
  'bus-both-ways': 1,
  'flight-to-lhasa': 2,
  'lhasa-ali-pulan': 3,
  'dwaraka-somnath': 4,
  'kamakhya-arunachal': 5,
};

/**
 * Resolves a stable numeric option code from a Route record.
 */
export function resolveOptionCode(route) {
  if (!route) return 1;
  if (route.code && ROUTE_CODE_TO_OPTION[route.code] !== undefined) {
    return ROUTE_CODE_TO_OPTION[route.code];
  }
  if (typeof route.routeNumber === 'number' && route.routeNumber > 0) {
    return route.routeNumber;
  }
  return 1;
}

/**
 * Resolves a stable numeric batch code from a Departure record.
 */
export function resolveBatchCode(departure) {
  if (!departure) return 1;
  if (typeof departure.batchNumber === 'number' && departure.batchNumber > 0) {
    return departure.batchNumber;
  }
  return 1;
}

/**
 * Generates the next sequential booking reference inside a database transaction
 * for the given optionCode and batchCode: SY2027<Option><Batch><001..999>.
 */
export async function generateNextBookingReference(tx, optionCode, batchCode) {
  const opt = String(optionCode ?? 1);
  const bat = String(batchCode ?? 1);
  const prefix = `SY2027${opt}${bat}`;

  const existing = await tx.booking.findMany({
    where: {
      bookingReference: {
        startsWith: prefix,
      },
    },
    select: {
      bookingReference: true,
    },
  });

  let maxSeq = 0;
  for (const row of existing) {
    const ref = row.bookingReference || '';
    if (!ref.startsWith(prefix)) continue;
    const suffix = ref.slice(prefix.length);
    if (/^\d{3}$/.test(suffix)) {
      const parsed = parseInt(suffix, 10);
      if (parsed > maxSeq) maxSeq = parsed;
    }
  }

  let nextSeq = maxSeq + 1;
  let candidate = `${prefix}${String(nextSeq).padStart(3, '0')}`;

  // Double-check uniqueness in case of non-contiguous references
  let collision = await tx.booking.findUnique({
    where: { bookingReference: candidate },
    select: { id: true },
  });
  while (collision) {
    nextSeq += 1;
    candidate = `${prefix}${String(nextSeq).padStart(3, '0')}`;
    collision = await tx.booking.findUnique({
      where: { bookingReference: candidate },
      select: { id: true },
    });
  }

  return candidate;
}

/**
 * Executes a booking creation transaction with automatic retry on Prisma P2002
 * unique constraint collisions so simultaneous bookings never fail or duplicate IDs.
 */
export async function withUniqueBookingRetry(fn, maxAttempts = 5) {
  let lastErr;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const isUniqueViolation =
        err?.code === 'P2002' ||
        String(err?.message || '').includes('Unique constraint failed');
      if (!isUniqueViolation || attempt === maxAttempts) {
        throw err;
      }
      // Small jittered backoff before retrying next sequence
      await new Promise((r) => setTimeout(r, 15 * attempt + Math.floor(Math.random() * 20)));
    }
  }
  throw lastErr;
}
