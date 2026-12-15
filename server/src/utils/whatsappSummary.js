const REQUIRED_TRAVELLER_DOCS = [
  { documentRef: 'SYPL-RISK-2027', title: 'Participant Risk Declaration (SYPL-RISK-2027)' },
  { documentRef: 'SYPL-MED-2027', title: 'Medical Fitness Certificate (SYPL-MED-2027)' },
  { documentRef: 'SYPL-INS-2027', title: 'High-Altitude Travel Insurance Proof (SYPL-INS-2027)' },
];

export function computeBookingFinancialSummary(booking) {
  const totalAmount = Number(booking?.totalAmount || 0);
  const payments = Array.isArray(booking?.payments) ? booking.payments : [];
  const refunds = Array.isArray(booking?.refunds) ? booking.refunds : [];

  const verifiedPaidRaw = payments
    .filter((p) => p.status === 'SUCCESS')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const completedRefundAmount = refunds
    .filter((r) => r.status === 'REFUND_COMPLETED')
    .reduce((sum, r) => sum + Number(r.refundAmount || 0), 0);

  const totalPaid =
    booking?.paymentStatus === 'REFUNDED'
      ? 0
      : Math.max(0, verifiedPaidRaw - completedRefundAmount);

  const pendingVerificationAmount = payments
    .filter((p) => p.status === 'PENDING_VERIFICATION')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const rejectedAmount = payments
    .filter((p) => p.status === 'FAILED' || p.status === 'REJECTED')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const balanceDue = Math.max(0, totalAmount - totalPaid);
  const isFullyPaid = totalAmount > 0 && balanceDue === 0 && booking?.paymentStatus !== 'REFUNDED';

  let effectivePaymentStatus = 'UNPAID';
  if (booking?.paymentStatus === 'REFUNDED') {
    effectivePaymentStatus = 'REFUNDED';
  } else if (isFullyPaid) {
    effectivePaymentStatus = 'FULLY PAID';
  } else if (totalPaid > 0) {
    effectivePaymentStatus = 'PARTIALLY PAID';
  } else if (pendingVerificationAmount > 0 || booking?.paymentStatus === 'PENDING_VERIFICATION') {
    effectivePaymentStatus = 'PENDING VERIFICATION';
  } else if (booking?.paymentStatus === 'REJECTED') {
    effectivePaymentStatus = 'REJECTED';
  }

  return {
    totalAmount,
    totalPaid,
    balanceDue,
    pendingVerificationAmount,
    rejectedAmount,
    completedRefundAmount,
    isFullyPaid,
    effectivePaymentStatus,
    paymentDeadline: booking?.paymentDeadline || null,
  };
}

export function computeBookingDocumentSummary(booking) {
  const travellers = Array.isArray(booking?.travellers) ? booking.travellers : [];
  const submissions = Array.isArray(booking?.documentSubmissions) ? booking.documentSubmissions : [];
  const uploadedDocs = Array.isArray(booking?.uploadedDocuments) ? booking.uploadedDocuments : [];

  const submittedVerified = [];
  const awaitingVerification = [];
  const rejected = [];
  const missing = [];

  for (const t of travellers) {
    const tName = t.fullName || 'Primary Yatri';
    const tSubs = Array.isArray(t.documentSubmissions) && t.documentSubmissions.length > 0
      ? t.documentSubmissions
      : submissions.filter((s) => s.travellerId === t.id);

    for (const reqDoc of REQUIRED_TRAVELLER_DOCS) {
      const sub = tSubs.find((s) => s.documentRef === reqDoc.documentRef);
      const uploadedFallback = uploadedDocs.find(
        (u) =>
          (!u.travellerId || u.travellerId === t.id) &&
          String(u.documentType || '').toUpperCase().includes(reqDoc.documentRef.split('-')[1])
      );

      if (!sub && !uploadedFallback) {
        missing.push({
          title: reqDoc.title,
          documentRef: reqDoc.documentRef,
          travellerName: tName,
        });
        continue;
      }

      const rawStatus = String(sub?.status || uploadedFallback?.verificationStatus || 'SUBMITTED_PENDING_REVIEW').toUpperCase();

      if (rawStatus.includes('VERIFIED') || rawStatus === 'APPROVED') {
        submittedVerified.push({
          title: reqDoc.title,
          documentRef: reqDoc.documentRef,
          travellerName: tName,
          status: rawStatus,
        });
      } else if (rawStatus.includes('REJECTED') || rawStatus.includes('CLARIFICATION')) {
        rejected.push({
          title: reqDoc.title,
          documentRef: reqDoc.documentRef,
          travellerName: tName,
          status: rawStatus,
        });
      } else if (rawStatus === 'PENDING_SUBMISSION') {
        missing.push({
          title: reqDoc.title,
          documentRef: reqDoc.documentRef,
          travellerName: tName,
        });
      } else {
        awaitingVerification.push({
          title: reqDoc.title,
          documentRef: reqDoc.documentRef,
          travellerName: tName,
          status: rawStatus,
        });
      }
    }
  }

  const allSubmitted = travellers.length > 0 && missing.length === 0 && rejected.length === 0;
  const allVerified =
    allSubmitted && awaitingVerification.length === 0 && submittedVerified.length > 0;

  return {
    submittedVerified,
    awaitingVerification,
    rejected,
    missing,
    allSubmitted,
    allVerified,
  };
}
