import { Router } from 'express';
import prisma from '../prisma.js';

const router = Router();

function parsePackageJson(p) {
  if (!p) return null;
  return {
    ...p,
    pricingDetails: p.pricingDetails ? JSON.parse(p.pricingDetails) : null,
    taxConfig: p.taxConfig ? JSON.parse(p.taxConfig) : null,
    accommodation: p.accommodation ? JSON.parse(p.accommodation) : [],
    dayItinerary: p.dayItinerary ? JSON.parse(p.dayItinerary) : [],
    inclusions: p.inclusions ? JSON.parse(p.inclusions) : [],
    exclusions: p.exclusions ? JSON.parse(p.exclusions) : [],
    cancellationPolicy: p.cancellationPolicy ? JSON.parse(p.cancellationPolicy) : null,
    permitNotes: p.permitNotes ? JSON.parse(p.permitNotes) : [],
    paymentTerms: p.paymentTerms ? JSON.parse(p.paymentTerms) : null,
    galleryImages: p.galleryImages ? JSON.parse(p.galleryImages) : [],
  };
}

// GET all packages
router.get('/', async (req, res, next) => {
  try {
    const packages = await prisma.package.findMany({
      include: {
        routes: {
          include: {
            pricingTiers: true,
          },
        },
        departures: {
          orderBy: { batchNumber: 'asc' },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const parsed = packages.map(parsePackageJson);
    res.json({ packages: parsed, count: parsed.length });
  } catch (error) {
    next(error);
  }
});

// GET package by id, packageId, or slug
router.get('/:idOrSlug', async (req, res, next) => {
  try {
    const { idOrSlug } = req.params;
    const pkg = await prisma.package.findFirst({
      where: {
        OR: [
          { id: idOrSlug },
          { packageId: idOrSlug },
          { slug: idOrSlug },
        ],
      },
      include: {
        routes: {
          include: {
            pricingTiers: true,
          },
        },
        departures: {
          orderBy: { batchNumber: 'asc' },
        },
      },
    });

    if (!pkg) {
      return res.status(404).json({ error: 'Package not found' });
    }

    res.json({ package: parsePackageJson(pkg) });
  } catch (error) {
    next(error);
  }
});

export default router;
