import nodemailer from 'nodemailer';
import prisma from '../prisma.js';

const DIVISION_LABELS = {
  KAILASH: 'Kailash Yatra',
  NEW_YATRAS: 'New Yatras',
  RETREATS: 'Retreats',
};

function isSmtpConfigured() {
  const enabled = process.env.EMAIL_SERVICE_ENABLED === 'true';
  const host = process.env.SMTP_HOST || '';
  const user = process.env.SMTP_USER || '';
  const pass = process.env.SMTP_PASS || '';
  return Boolean(
    enabled &&
    host &&
    user &&
    pass &&
    !user.toLowerCase().includes('placeholder') &&
    !pass.toLowerCase().includes('placeholder')
  );
}

function createTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: parseInt(process.env.SMTP_PORT || '587', 10) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

function getPaymentSummary(booking) {
  const paidPayments = (booking.payments || []).filter((p) => p.status === 'SUCCESS');
  const totalPaid = paidPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
  const balanceDue = Math.max(0, (booking.totalAmount || 0) - totalPaid);
  return { totalPaid, balanceDue };
}

function getStatusBanner(booking, eventType) {
  const pStatus = booking.paymentStatus || 'UNPAID';
  if (pStatus === 'PAID') {
    return {
      subjectPrefix: 'Payment Confirmed & Booking Confirmed',
      heading: 'Payment Confirmed — Your Journey is Confirmed',
      note: 'Full payment has been verified and recorded.',
    };
  }
  if (pStatus === 'PARTIALLY_PAID') {
    return {
      subjectPrefix: 'Payment Received (Partial) & Booking Confirmed',
      heading: 'Advance / Partial Payment Received',
      note: 'Your registration payment has been received. Balance payment remains due per schedule.',
    };
  }
  if (pStatus === 'PENDING_VERIFICATION') {
    return {
      subjectPrefix: 'Booking Acknowledgement (Offline Payment Verification Pending)',
      heading: 'Booking Acknowledgement — Payment Verification Pending',
      note: 'Your booking has been registered. Offline payment is currently awaiting administrative verification and is not yet marked as paid.',
    };
  }
  return {
    subjectPrefix: eventType === 'PAYMENT_UPDATED' ? 'Booking Payment Status Update' : 'Booking Acknowledgement',
    heading: 'Booking Acknowledgement — Payment Pending',
    note: 'Your booking request has been saved. Payment has not yet been completed.',
  };
}

function buildCustomerEmailHtml(booking, banner, summary, dashboardUrl) {
  const divisionLabel = DIVISION_LABELS[booking.division] || booking.division || 'Kailash Yatra';
  const programmeName = booking.package?.title || booking.route?.name || 'Shloka Yatra Programme';
  const scheduleName = booking.departure?.name || 'Scheduled Batch';
  const bookedDate = booking.createdAt
    ? new Date(booking.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : new Date().toLocaleDateString('en-IN');

  return `
    <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:640px;margin:0 auto;border:1px solid #E2E5E9;border-radius:12px;overflow:hidden;background:#ffffff;color:#111111;">
      <div style="background:#041329;color:#ffffff;padding:24px 28px;border-bottom:3px solid #D9A441;">
        <div style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#D9A441;font-weight:700;">Shloka Yatra 2027 • ${divisionLabel}</div>
        <h1 style="margin:8px 0 0;font-size:20px;line-height:1.3;">${banner.heading}</h1>
      </div>
      <div style="padding:24px 28px;line-height:1.6;font-size:14px;">
        <p>Namaste <strong>${booking.contactName}</strong>,</p>
        <p>${banner.note}</p>
        <table style="width:100%;border-collapse:collapse;margin:18px 0;background:#F8F9FA;border:1px solid #E2E5E9;">
          <tr><td style="padding:10px 14px;border-bottom:1px solid #E2E5E9;font-weight:600;">Booking Reference</td><td style="padding:10px 14px;border-bottom:1px solid #E2E5E9;font-family:monospace;font-weight:700;">${booking.bookingReference}</td></tr>
          <tr><td style="padding:10px 14px;border-bottom:1px solid #E2E5E9;font-weight:600;">Division</td><td style="padding:10px 14px;border-bottom:1px solid #E2E5E9;">${divisionLabel}</td></tr>
          <tr><td style="padding:10px 14px;border-bottom:1px solid #E2E5E9;font-weight:600;">Programme / Package</td><td style="padding:10px 14px;border-bottom:1px solid #E2E5E9;">${programmeName}</td></tr>
          <tr><td style="padding:10px 14px;border-bottom:1px solid #E2E5E9;font-weight:600;">Schedule / Batch</td><td style="padding:10px 14px;border-bottom:1px solid #E2E5E9;">${scheduleName}</td></tr>
          <tr><td style="padding:10px 14px;border-bottom:1px solid #E2E5E9;font-weight:600;">Participants</td><td style="padding:10px 14px;border-bottom:1px solid #E2E5E9;">${booking.totalTravellers}</td></tr>
          <tr><td style="padding:10px 14px;border-bottom:1px solid #E2E5E9;font-weight:600;">Booking Date</td><td style="padding:10px 14px;border-bottom:1px solid #E2E5E9;">${bookedDate}</td></tr>
          <tr><td style="padding:10px 14px;border-bottom:1px solid #E2E5E9;font-weight:600;">Total Amount</td><td style="padding:10px 14px;border-bottom:1px solid #E2E5E9;">₹${(booking.totalAmount || 0).toLocaleString('en-IN')}</td></tr>
          <tr><td style="padding:10px 14px;border-bottom:1px solid #E2E5E9;font-weight:600;">Amount Paid</td><td style="padding:10px 14px;border-bottom:1px solid #E2E5E9;">₹${summary.totalPaid.toLocaleString('en-IN')}</td></tr>
          <tr><td style="padding:10px 14px;border-bottom:1px solid #E2E5E9;font-weight:600;">Balance Due</td><td style="padding:10px 14px;border-bottom:1px solid #E2E5E9;">₹${summary.balanceDue.toLocaleString('en-IN')}</td></tr>
          <tr><td style="padding:10px 14px;font-weight:600;">Payment Status</td><td style="padding:10px 14px;font-weight:700;">${booking.paymentStatus}</td></tr>
        </table>
        <p style="margin-top:20px;">
          <a href="${dashboardUrl}" style="display:inline-block;background:#D9A441;color:#041329;text-decoration:none;padding:10px 20px;border-radius:8px;font-weight:700;">View Booking in Member Dashboard</a>
        </p>
        <p style="margin-top:20px;color:#555555;font-size:12px;">
          For assistance, contact Shloka Yatra Support at +91 6366852888 or volunteer@shloka.com.
        </p>
      </div>
    </div>
  `;
}

function buildAdminEmailHtml(booking, banner, summary) {
  const divisionLabel = DIVISION_LABELS[booking.division] || booking.division || 'Kailash Yatra';
  const programmeName = booking.package?.title || booking.route?.name || 'Shloka Yatra Programme';
  const scheduleName = booking.departure?.name || 'Scheduled Batch';

  return `
    <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:640px;margin:0 auto;border:1px solid #E2E5E9;border-radius:12px;overflow:hidden;background:#ffffff;color:#111111;">
      <div style="background:#041329;color:#ffffff;padding:20px 24px;border-bottom:3px solid #D9A441;">
        <div style="font-size:12px;text-transform:uppercase;color:#D9A441;font-weight:700;">Admin Notification • ${divisionLabel}</div>
        <h2 style="margin:6px 0 0;font-size:18px;">[${divisionLabel}] Booking ${booking.bookingReference} — ${banner.subjectPrefix}</h2>
      </div>
      <div style="padding:20px 24px;font-size:14px;line-height:1.6;">
        <table style="width:100%;border-collapse:collapse;background:#F8F9FA;border:1px solid #E2E5E9;">
          <tr><td style="padding:8px 12px;border-bottom:1px solid #E2E5E9;font-weight:600;">Division</td><td style="padding:8px 12px;border-bottom:1px solid #E2E5E9;font-weight:700;">${divisionLabel}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #E2E5E9;font-weight:600;">Booking Reference</td><td style="padding:8px 12px;border-bottom:1px solid #E2E5E9;font-family:monospace;">${booking.bookingReference}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #E2E5E9;font-weight:600;">Customer Name</td><td style="padding:8px 12px;border-bottom:1px solid #E2E5E9;">${booking.contactName}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #E2E5E9;font-weight:600;">Customer Email</td><td style="padding:8px 12px;border-bottom:1px solid #E2E5E9;">${booking.contactEmail}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #E2E5E9;font-weight:600;">Customer Phone</td><td style="padding:8px 12px;border-bottom:1px solid #E2E5E9;">${booking.contactPhone}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #E2E5E9;font-weight:600;">Programme / Batch</td><td style="padding:8px 12px;border-bottom:1px solid #E2E5E9;">${programmeName} (${scheduleName})</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #E2E5E9;font-weight:600;">Participants</td><td style="padding:8px 12px;border-bottom:1px solid #E2E5E9;">${booking.totalTravellers}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #E2E5E9;font-weight:600;">Booking Amount</td><td style="padding:8px 12px;border-bottom:1px solid #E2E5E9;">₹${(booking.totalAmount || 0).toLocaleString('en-IN')} (Paid: ₹${summary.totalPaid.toLocaleString('en-IN')})</td></tr>
          <tr><td style="padding:8px 12px;font-weight:600;">Booking / Payment Status</td><td style="padding:8px 12px;font-weight:700;">${booking.status} / ${booking.paymentStatus}</td></tr>
        </table>
      </div>
    </div>
  `;
}

async function deliverSingleEmail({ to, subject, html, bookingId, dedupeKey, recipientRole, division }) {
  const existing = await prisma.auditLog.findFirst({
    where: {
      entity: 'EMAIL_NOTIFICATION',
      entityId: bookingId,
      action: 'EMAIL_DELIVERED',
      details: { contains: `"dedupeKey":"${dedupeKey}"` },
    },
  });

  if (existing) {
    return { skippedDuplicate: true, dedupeKey };
  }

  const from = process.env.EMAIL_FROM || 'Shloka Yatra <volunteers@shlloka.com>';

  if (!isSmtpConfigured()) {
    await prisma.auditLog.create({
      data: {
        userEmail: to,
        action: 'EMAIL_SANDBOX_LOGGED',
        entity: 'EMAIL_NOTIFICATION',
        entityId: bookingId,
        details: JSON.stringify({
          dedupeKey,
          recipientRole,
          division,
          to,
          from,
          subject,
          mode: 'SANDBOX_NO_SMTP',
          loggedAt: new Date().toISOString(),
        }),
      },
    });
    return { delivered: false, sandboxLogged: true, to, subject, dedupeKey };
  }

  try {
    const transporter = createTransporter();
    const info = await transporter.sendMail({ from, to, subject, html });
    await prisma.auditLog.create({
      data: {
        userEmail: to,
        action: 'EMAIL_DELIVERED',
        entity: 'EMAIL_NOTIFICATION',
        entityId: bookingId,
        details: JSON.stringify({
          dedupeKey,
          recipientRole,
          division,
          to,
          subject,
          messageId: info.messageId,
          deliveredAt: new Date().toISOString(),
        }),
      },
    });
    return { delivered: true, messageId: info.messageId, to, subject, dedupeKey };
  } catch (err) {
    await prisma.auditLog.create({
      data: {
        userEmail: to,
        action: 'EMAIL_DELIVERY_FAILED',
        entity: 'EMAIL_NOTIFICATION',
        entityId: bookingId,
        details: JSON.stringify({
          dedupeKey,
          recipientRole,
          division,
          to,
          subject,
          html,
          error: err.message,
          failedAt: new Date().toISOString(),
        }),
      },
    });
    return { delivered: false, failed: true, error: err.message, to, dedupeKey };
  }
}

/**
 * Sends transactional booking confirmation / acknowledgement emails to both
 * the customer and the admin inbox (volunteer@shloka.com), safely deduplicated.
 */
export async function sendBookingNotificationEmails(bookingOrId, { eventType = 'BOOKING_ACKNOWLEDGEMENT', eventKey = 'INITIAL' } = {}) {
  try {
    const bookingId = typeof bookingOrId === 'string' ? bookingOrId : bookingOrId?.id;
    if (!bookingId) return null;

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        package: true,
        route: true,
        departure: true,
        payments: true,
      },
    });
    if (!booking) return null;

    const summary = getPaymentSummary(booking);
    const banner = getStatusBanner(booking, eventType);
    const divisionLabel = DIVISION_LABELS[booking.division] || booking.division || 'Kailash Yatra';
    const frontendBase = process.env.CORS_ORIGIN || 'http://localhost:5173';
    const dashboardUrl = `${frontendBase}/account`;
    const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL || 'volunteer@shloka.com';

    const customerResult = await deliverSingleEmail({
      to: booking.contactEmail,
      subject: `Shloka Yatra ${divisionLabel} — ${banner.subjectPrefix} (${booking.bookingReference})`,
      html: buildCustomerEmailHtml(booking, banner, summary, dashboardUrl),
      bookingId: booking.id,
      dedupeKey: `CUSTOMER_${eventType}_${eventKey}`,
      recipientRole: 'CUSTOMER',
      division: booking.division,
    });

    const adminResult = await deliverSingleEmail({
      to: adminEmail,
      subject: `[${divisionLabel}] New Booking Update ${booking.bookingReference} (${booking.paymentStatus})`,
      html: buildAdminEmailHtml(booking, banner, summary),
      bookingId: booking.id,
      dedupeKey: `ADMIN_${eventType}_${eventKey}`,
      recipientRole: 'ADMIN',
      division: booking.division,
    });

    return { customerResult, adminResult };
  } catch (err) {
    console.error('[EMAIL_SERVICE_ERROR]', err.message);
    return { error: err.message };
  }
}

/**
 * Retries a previously failed email logged in AuditLog.
 */
export async function retryFailedEmail(auditLogId) {
  const log = await prisma.auditLog.findUnique({ where: { id: auditLogId } });
  if (!log || log.action !== 'EMAIL_DELIVERY_FAILED') {
    return { retried: false, reason: 'No failed email log found' };
  }
  const payload = JSON.parse(log.details || '{}');
  return deliverSingleEmail({
    to: payload.to,
    subject: payload.subject,
    html: payload.html || '<p>Shloka Yatra booking notification retry.</p>',
    bookingId: log.entityId,
    dedupeKey: payload.dedupeKey,
    recipientRole: payload.recipientRole,
    division: payload.division,
  });
}
