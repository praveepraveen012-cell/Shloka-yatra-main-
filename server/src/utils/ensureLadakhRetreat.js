import prisma from '../prisma.js';

/**
 * Ensures the Ladakh Retreat programme exists in the RETREATS division
 * without inventing unconfirmed dates, prices, itinerary, or inclusions.
 * Missing factual details remain blank/pending and are editable from the Retreats Admin Panel.
 */
export async function ensureLadakhRetreat() {
  const pkgIdSlug = 'ladakh-retreat-2027';
  let pkg = await prisma.package.findFirst({
    where: {
      OR: [
        { packageId: pkgIdSlug },
        { slug: 'ladakh-retreat' },
      ],
    },
  });

  if (!pkg) {
    pkg = await prisma.package.create({
      data: {
        packageId: pkgIdSlug,
        slug: 'ladakh-retreat',
        title: 'Ladakh Retreat',
        destination: 'Ladakh',
        duration: 'To be announced',
        description:
          'Ladakh Retreat programme by Shloka Yatra. Exact retreat dates, pricing, itinerary, accommodation, inclusions, and capacity are managed from the Retreats Admin Panel.',
        startingPriceInr: 0,
        pricingDetails: JSON.stringify({
          pendingClientConfirmation: true,
          note: 'Retreat pricing to be updated by Admin in Retreats Admin Panel.',
        }),
        taxConfig: JSON.stringify({
          pendingClientConfirmation: true,
        }),
        accommodation: JSON.stringify([]),
        dayItinerary: JSON.stringify([]),
        inclusions: JSON.stringify([]),
        exclusions: JSON.stringify([]),
        cancellationPolicy: JSON.stringify({
          summary: 'Standard Shloka Yatra cancellation terms apply once retreat schedule is confirmed.',
        }),
        permitNotes: JSON.stringify([]),
        paymentTerms: JSON.stringify({
          depositInr: 0,
          note: 'Payment schedule pending final retreat confirmation.',
        }),
        heroImage: '/assets/shlloka-yatra/images/division_retreats.jpg',
        galleryImages: JSON.stringify(['/assets/shlloka-yatra/images/division_retreats.jpg']),
        status: 'AVAILABLE',
        division: 'RETREATS',
        isFeatured: true,
      },
    });
  }

  // Ensure Route exists for Ladakh Retreat
  let route = await prisma.route.findFirst({
    where: {
      OR: [
        { code: 'ladakh-retreat' },
        { packageId: pkg.id },
      ],
    },
  });

  if (!route) {
    route = await prisma.route.create({
      data: {
        routeNumber: 6,
        code: 'ladakh-retreat',
        name: 'Ladakh Retreat',
        titleTag: 'Ladakh Retreat',
        approachType: 'RETREAT',
        durationDays: 0,
        description: pkg.description,
        highlights: JSON.stringify([]),
        itinerary: JSON.stringify([]),
        startingFromInr: 0,
        image: '/assets/shlloka-yatra/images/division_retreats.jpg',
        isActive: true,
        packageId: pkg.id,
        division: 'RETREATS',
      },
    });

    await prisma.pricingTier.createMany({
      data: [
        {
          routeId: route.id,
          passportType: 'INDIAN',
          basePrice: 0,
          currency: 'INR',
          gstPercentage: 5.0,
          foreignAirfareSupplement: 0,
          depositRequired: 0,
          termsNotes: 'Pending client confirmation — editable in Retreats Admin Panel.',
        },
        {
          routeId: route.id,
          passportType: 'FOREIGN',
          basePrice: 0,
          currency: 'INR',
          gstPercentage: 0.0,
          foreignAirfareSupplement: 0,
          depositRequired: 0,
          termsNotes: 'Pending client confirmation — editable in Retreats Admin Panel.',
        },
      ],
    });
  }

  // Ensure initial Departure/Schedule exists in RETREATS division
  const existingDep = await prisma.departure.findFirst({
    where: {
      OR: [
        { packageId: pkg.id },
        { division: 'RETREATS', name: { contains: 'Ladakh' } },
      ],
    },
  });

  if (!existingDep) {
    const maxBatch = await prisma.departure.aggregate({
      _max: { batchNumber: true },
    });
    const nextBatchNum = Math.max(11, (maxBatch._max?.batchNumber || 10) + 1);

    await prisma.departure.create({
      data: {
        batchNumber: nextBatchNum,
        name: 'Ladakh Retreat — Schedule Pending Confirmation',
        slug: `ladakh-retreat-schedule-${nextBatchNum}`,
        arrivalDate: new Date('2027-07-01T00:00:00.000Z'),
        departureDate: new Date('2027-07-01T00:00:00.000Z'),
        totalDays: 0,
        isFullMoon: false,
        totalCapacity: 20,
        bookedSeats: 0,
        status: 'AVAILABLE',
        packageId: pkg.id,
        division: 'RETREATS',
      },
    });
  }

  return pkg;
}
