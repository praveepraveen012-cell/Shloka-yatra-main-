import prisma from '../prisma.js';

/**
 * Standardized departure seat allocation and real-time synchronizer.
 * Calculates booked seats strictly from authoritative, active booking records
 * (excluding cancelled, rejected or expired bookings).
 *
 * @param {string} departureId - UUID of the departure batch
 * @param {object} [tx] - Optional Prisma transaction client
 * @returns {Promise<object>} Updated departure with seat breakdown
 */
export async function syncDepartureSeats(departureId, tx = prisma) {
  if (!departureId) return null;

  const departure = await tx.departure.findUnique({
    where: { id: departureId },
    include: {
      bookings: {
        where: {
          status: { notIn: ['CANCELLED', 'REJECTED', 'EXPIRED'] },
          paymentStatus: { notIn: ['REJECTED'] },
        },
        select: {
          id: true,
          totalTravellers: true,
          bookingSource: true,
          status: true,
          paymentStatus: true,
        },
      },
    },
  });

  if (!departure) return null;

  let websiteBookedSeats = 0;
  let manualBookedSeats = 0;

  for (const b of departure.bookings) {
    const travellers = Number(b.totalTravellers) || 1;
    const src = (b.bookingSource || 'WEBSITE').toUpperCase();
    if (src === 'MANUAL' || src === 'ADMIN' || src === 'PHONE' || src === 'WHATSAPP' || src === 'OFFLINE') {
      manualBookedSeats += travellers;
    } else {
      websiteBookedSeats += travellers;
    }
  }

  const totalBooked = websiteBookedSeats + manualBookedSeats;
  const availableSeats = Math.max(0, departure.totalCapacity - totalBooked);

  // Preserve explicit manual administrative CLOSED status
  let newStatus = departure.status;
  if (departure.status !== 'CLOSED') {
    if (availableSeats <= 0) {
      newStatus = 'FULL';
    } else if (availableSeats <= 5) {
      newStatus = 'LIMITED';
    } else {
      newStatus = 'AVAILABLE';
    }
  }

  const updated = await tx.departure.update({
    where: { id: departureId },
    data: {
      bookedSeats: totalBooked,
      status: newStatus,
    },
  });

  return {
    ...updated,
    availableSeats,
    websiteBookedSeats,
    manualBookedSeats,
  };
}

/**
 * Helper to enrich a departure record with real-time seat statistics
 */
export function formatDepartureSeats(departure, activeBookings = []) {
  let websiteBookedSeats = 0;
  let manualBookedSeats = 0;

  for (const b of activeBookings) {
    const travellers = Number(b.totalTravellers) || 1;
    const src = (b.bookingSource || 'WEBSITE').toUpperCase();
    if (src === 'MANUAL' || src === 'ADMIN' || src === 'PHONE' || src === 'WHATSAPP' || src === 'OFFLINE') {
      manualBookedSeats += travellers;
    } else {
      websiteBookedSeats += travellers;
    }
  }

  const bookedSeats = departure.bookedSeats ?? (websiteBookedSeats + manualBookedSeats);
  const availableSeats = Math.max(0, (departure.totalCapacity || 0) - bookedSeats);

  return {
    ...departure,
    bookedSeats,
    availableSeats,
    websiteBookedSeats,
    manualBookedSeats,
  };
}
