import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../../..');

const sqliteSchemaPath = path.join(rootDir, 'prisma', 'schema.prisma');
const mysqlSchemaPath = path.join(rootDir, 'prisma', 'schema.mysql.prisma');

let schema = fs.readFileSync(sqliteSchemaPath, 'utf8');

// 1. Switch datasource provider to MySQL
schema = schema.replace(/provider\s*=\s*"sqlite"/, 'provider = "mysql"');

// 2. Annotate long text / JSON / markdown / signature String columns with @db.Text for MySQL
const longTextFields = [
  'description',
  'notes',
  'highlights',
  'itinerary',
  'pricingDetails',
  'taxConfig',
  'accommodation',
  'dayItinerary',
  'inclusions',
  'exclusions',
  'cancellationPolicy',
  'permitNotes',
  'paymentTerms',
  'galleryImages',
  'termsNotes',
  'offlinePaymentRejectionReason',
  'cancellationReason',
  'internalNotes',
  'address',
  'medicalConditions',
  'allergies',
  'medications',
  'rejectionReason',
  'adminNotes',
  'gatewayResponse',
  'packageDetails',
  'contentMarkdown',
  'message',
  'details',
  'deletionReason',
  'messageContent',
  'content',
  'formData',
  'pageInitials',
  'acknowledgements',
  'signatureData',
  'witnessSignature',
  'reviewNote',
  'clinicalObservation',
  'userAgent',
];

for (const field of longTextFields) {
  const re = new RegExp(`^(\\s+${field}\\s+String\\??)(.*)$`, 'gm');
  schema = schema.replace(re, (full, p1, p2) => {
    if (full.includes('@db.')) return full;
    return `${p1} @db.Text${p2}`;
  });
}

// 3. Replace floating-point fields with exact MySQL Decimal precision
schema = schema
  .replace(/gstPercentage\s+Float/g, 'gstPercentage Decimal @db.Decimal(5, 2)')
  .replace(/cancellationChargeRate\s+Float/g, 'cancellationChargeRate Decimal @db.Decimal(5, 4)');

fs.writeFileSync(mysqlSchemaPath, schema, 'utf8');
console.log(`Generated MySQL schema at ${mysqlSchemaPath}`);
