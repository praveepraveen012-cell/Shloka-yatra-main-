import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle,
  Clock,
  CreditCard,
  Download,
  FileCheck,
  FileText,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Send,
  Shield,
  ShieldCheck,
  User,
  Users,
  XCircle,
  AlertCircle,
  ExternalLink,
  Edit2,
  X,
  CheckCircle2,
} from 'lucide-react';
import AdminLayout from '../../components/AdminLayout';
import api from '../../services/api';

function formatInr(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

function getDynamicFinancials(b) {
  const fs = b?.financialSummary || {};
  const totalAmount = Number(fs.totalAmount ?? b?.totalAmount ?? 0);
  const totalPaid = Number(fs.totalPaid ?? 0);
  const balanceDue = Number(fs.balanceDue ?? Math.max(0, totalAmount - totalPaid));
  const pendingVerificationAmount = Number(fs.pendingVerificationAmount ?? 0);
  const isFullyPaid = Boolean(fs.isFullyPaid ?? (totalAmount > 0 && balanceDue === 0 && b?.paymentStatus !== 'REFUNDED'));
  const status =
    fs.effectivePaymentStatus ||
    (b?.paymentStatus === 'REFUNDED'
      ? 'REFUNDED'
      : isFullyPaid
      ? 'FULLY PAID'
      : totalPaid > 0
      ? 'PARTIALLY PAID'
      : pendingVerificationAmount > 0 || b?.paymentStatus === 'PENDING_VERIFICATION'
      ? 'PENDING VERIFICATION'
      : b?.paymentStatus === 'REJECTED'
      ? 'REJECTED'
      : 'UNPAID');

  return {
    totalAmount,
    totalPaid,
    balanceDue,
    pendingVerificationAmount,
    isFullyPaid,
    status,
    paymentDeadline: fs.paymentDeadline || b?.paymentDeadline || null,
  };
}

function getDynamicDocuments(b) {
  const ds = b?.documentSummary;
  if (ds) return ds;
  return {
    submittedVerified: [],
    awaitingVerification: [],
    rejected: [],
    missing: [],
    allSubmitted: false,
    allVerified: false,
  };
}

function buildPaymentSummaryBlock(b) {
  const f = getDynamicFinancials(b);
  const lines = [
    `Total Package Amount: ${formatInr(f.totalAmount)}`,
    `Amount Paid: ${formatInr(f.totalPaid)}`,
    f.isFullyPaid
      ? `Outstanding Balance: ₹0`
      : `Remaining Amount: ${formatInr(f.balanceDue)}`,
    `Payment Status: ${f.status}`,
  ];
  if (f.pendingVerificationAmount > 0 && !f.isFullyPaid) {
    lines.push(`Pending Verification: ${formatInr(f.pendingVerificationAmount)} (unverified)`);
  }
  if (f.paymentDeadline && !f.isFullyPaid) {
    lines.push(`Payment Deadline: ${new Date(f.paymentDeadline).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`);
  }
  return lines.join('\n');
}

function buildDocumentSummaryBlock(b) {
  const d = getDynamicDocuments(b);
  if (d.allVerified) {
    return 'Document Status: All required documents have been submitted and verified.';
  }
  if (d.allSubmitted && d.awaitingVerification.length === 0) {
    return 'Document Status: All required documents have been submitted.';
  }

  const sections = [];
  if (d.missing.length > 0) {
    sections.push(
      `The following documents are pending submission:\n${d.missing
        .map((item) => `- ${item.title} (${item.travellerName})`)
        .join('\n')}`
    );
  }
  if (d.rejected.length > 0) {
    sections.push(
      `The following documents require resubmission:\n${d.rejected
        .map((item) => `- ${item.title} (${item.travellerName})`)
        .join('\n')}`
    );
  }
  if (d.awaitingVerification.length > 0) {
    sections.push(
      `Received and awaiting verification:\n${d.awaitingVerification
        .map((item) => `- ${item.title} (${item.travellerName})`)
        .join('\n')}`
    );
  }
  if (sections.length === 0) {
    return 'Document Status: All required documents have been submitted.';
  }
  return `Document Update:\n${sections.join('\n\n')}`;
}

function buildActionInstruction(b) {
  const f = getDynamicFinancials(b);
  const d = getDynamicDocuments(b);
  const needsDocs = d.missing.length > 0 || d.rejected.length > 0;

  if (f.status === 'PENDING VERIFICATION') {
    return needsDocs
      ? 'Your payment is currently awaiting verification. Meanwhile, kindly submit the pending documents to complete your registration.'
      : 'Your payment has been received and is currently awaiting verification. We will notify you once cleared.';
  }
  if (f.isFullyPaid) {
    return needsDocs
      ? 'Kindly submit the pending documents to complete your registration process.'
      : 'Thank you for completing your payment and document requirements.';
  }
  if (f.totalPaid > 0) {
    return needsDocs
      ? `Kindly complete the remaining balance of ${formatInr(f.balanceDue)} and submit the pending documents.`
      : `Kindly complete the remaining balance of ${formatInr(f.balanceDue)} to finalize your yatra clearances.`;
  }
  return needsDocs
    ? 'Kindly complete your applicable initial payment and submit the pending documents to proceed with permit processing.'
    : 'Kindly complete your applicable initial payment to proceed with your booking.';
}

const WHATSAPP_TEMPLATES = {
  BOOKING_RECEIVED: {
    name: '1. Booking Status, Payment & Document Summary',
    generate: (b) => {
      const f = getDynamicFinancials(b);
      const intro = f.isFullyPaid
        ? 'Your Shloka Yatra booking has been confirmed and paid in full.'
        : f.status === 'PENDING VERIFICATION'
        ? 'Your Shloka Yatra booking has been received and your payment is awaiting verification.'
        : 'Your Shloka Yatra booking has been received.';
      return `Dear ${b.contactName},\n\n${intro}\n\nBooking Reference: ${b.bookingReference}\nBatch: ${b.departure?.name || '2027 Batch'}\n\n${buildPaymentSummaryBlock(b)}\n\n${buildDocumentSummaryBlock(b)}\n\n${buildActionInstruction(b)}\n\nFor assistance, contact +91 6366852888.\n\nShloka Yatra Team`;
    },
  },
  ADVANCE_RECEIVED: {
    name: '2. Payment Receipt & Balance Acknowledgement',
    generate: (b) => {
      const f = getDynamicFinancials(b);
      const header =
        f.totalPaid > 0
          ? `We have received and verified a payment of ${formatInr(f.totalPaid)} for your Shloka Yatra 2027 booking (${b.bookingReference}).`
          : f.status === 'PENDING VERIFICATION'
          ? `Your payment submission of ${formatInr(f.pendingVerificationAmount)} for booking (${b.bookingReference}) is currently pending verification.`
          : `No verified payment has been received yet for your Shloka Yatra 2027 booking (${b.bookingReference}).`;
      return `Dear ${b.contactName},\n\n${header}\n\n${buildPaymentSummaryBlock(b)}\n\n${buildDocumentSummaryBlock(b)}\n\n${buildActionInstruction(b)}\n\nFor assistance, contact +91 6366852888.\n\nShloka Yatra Team`;
    },
  },
  FULL_PAYMENT_CONFIRMED: {
    name: '3. Full Payment Confirmed & Seat Allocation',
    generate: (b) => {
      const f = getDynamicFinancials(b);
      if (!f.isFullyPaid) {
        return `Dear ${b.contactName},\n\nHere is the latest payment and document summary for your Shloka Yatra 2027 booking (${b.bookingReference}):\n\n${buildPaymentSummaryBlock(b)}\n\n${buildDocumentSummaryBlock(b)}\n\n${buildActionInstruction(b)}\n\nFor assistance, contact +91 6366852888.\n\nShloka Yatra Team`;
      }
      return `Dear ${b.contactName},\n\nYour Shloka Yatra booking payment has been completed successfully.\n\nBooking Reference: ${b.bookingReference}\nBatch: ${b.departure?.name || '2027 Batch'}\n\n${buildPaymentSummaryBlock(b)}\n\n${buildDocumentSummaryBlock(b)}\n\n${buildActionInstruction(b)}\n\nShloka Yatra Team`;
    },
  },
  BALANCE_REMINDER: {
    name: '4. Balance Payment Reminder',
    generate: (b) => {
      const f = getDynamicFinancials(b);
      if (f.isFullyPaid) {
        return `Dear ${b.contactName},\n\nYour Shloka Yatra booking (${b.bookingReference}) is already paid in full with ₹0 remaining balance.\n\n${buildPaymentSummaryBlock(b)}\n\n${buildDocumentSummaryBlock(b)}\n\nShloka Yatra Team`;
      }
      return `Dear ${b.contactName},\n\nThis is a reminder regarding the remaining payment for your Shloka Yatra 2027 booking (${b.bookingReference}).\n\n${buildPaymentSummaryBlock(b)}\n\n${buildActionInstruction(b)}\n\nFor assistance, contact +91 6366852888.\n\nShloka Yatra Finance Desk`;
    },
  },
  DOCS_PENDING: {
    name: '5. Document Submission Status Update',
    generate: (b) =>
      `Dear ${b.contactName},\n\nDocument update for your Shloka Yatra 2027 booking (${b.bookingReference}):\n\n${buildDocumentSummaryBlock(b)}\n\n${buildPaymentSummaryBlock(b)}\n\n${buildActionInstruction(b)}\n\nFor assistance, contact +91 6366852888.\n\nShloka Yatra Operations Desk`,
  },
  DOCS_VERIFIED: {
    name: '6. Documents Verified & Permit Filing Initiated',
    generate: (b) =>
      `Dear ${b.contactName},\n\nCompliance update for Booking Ref ${b.bookingReference}:\n\n${buildDocumentSummaryBlock(b)}\n\n${buildPaymentSummaryBlock(b)}\n\nFor assistance, contact +91 6366852888.\n\nShloka Yatra Pilgrimage Command`,
  },
  DEPARTURE_APPROACHING: {
    name: '7. Departure Approaching Advisory',
    generate: (b) =>
      `🙏 Hari Om, ${b.contactName} Ji!\n\nYour sacred pilgrimage to Mount Kailash and Lake Manasarovar departs in approximately 30 days!\n\n📌 Batch: *${b.departure?.name}*\n📅 Reporting in Kathmandu: *${new Date(b.departure?.arrivalDate).toLocaleDateString()}*\n\nPlease ensure physical cardio preparation, stair climbing, and deep pranayama routines are maintained. Our Kathmandu representative will reach out next week.\n— Shloka Yatra Operations Desk`,
  },
  PACKING_GUIDE: {
    name: '8. Packing & Down Jacket Guidelines',
    generate: (b) =>
      `🙏 Hari Om, ${b.contactName} Ji!\n\nHere is your essential packing checklist for Kailash Mansarovar Yatra 2027:\n\n🧥 Provided by Shloka Yatra: High-altitude down jacket & expedition duffel bag (handed over during Kathmandu briefing).\n🎒 Personal items needed: Broken-in trekking boots, thermal inners (3-4 sets), UV sunglasses (Cat 3/4), SPF 50+ sunscreen, lip balm, personal medication, and thermos flask.\n\nDetailed packing guide is available on our portal.\n— Shloka Yatra Team`,
  },
  MEDICAL_ADVISORY: {
    name: '9. High-Altitude Medical Advisory',
    generate: (b) =>
      `🙏 Hari Om, ${b.contactName} Ji!\n\nImportant medical advisory for high-altitude trekking across Tibet (3,700m - 5,630m):\n\n1. Hydration is vital: consume 4-5 litres of warm water/fluids daily.\n2. Consult your physician regarding Acetazolamide (Diamox) prophylactic regimen.\n3. Our team carries certified oxygen cylinders and hyperbaric equipment throughout the journey.\n\nSafety is our supreme priority.\n— Shloka Yatra Medical Operations`,
  },
  BRIEFING_SCHEDULE: {
    name: '10. Kathmandu Briefing & Orientation Schedule',
    generate: (b) =>
      `🙏 Hari Om, ${b.contactName} Ji!\n\nWelcome schedule for Day 1 in Kathmandu:\n\n📍 Venue: Official 5-Star Hotel Ballroom, Kathmandu\n⏰ Time: 5:00 PM Nepal Time\n📋 Agenda: Yatra kit distribution, sacred Rudra Homam orientation, passport handover for China Group Visa stamping, and Q&A with Sherpa leaders.\n\nAttendance is mandatory for all yatris in Booking Ref *${b.bookingReference}*.\n— Shloka Yatra Command`,
  },
  ROUTE_UPDATE: {
    name: '11. Operational Route & Border Update',
    generate: (b) =>
      `🙏 Hari Om, ${b.contactName} Ji!\n\nImportant route operational update for Booking Ref *${b.bookingReference}*:\n\nAll mountain road conditions and border checkpoints on your route (*${b.route?.name}*) have been inspected and cleared by our advance sherpa logistics team.\n\nPlease refer to your portal for the updated road transit timings.\n— Shloka Yatra Operations Desk`,
  },
  CANCELLATION_NOTICE: {
    name: '12. Booking Cancellation Notice',
    generate: (b) =>
      `🙏 Hari Om, ${b.contactName} Ji!\n\nThis message confirms that Booking Reference *${b.bookingReference}* has been processed for cancellation as per your request.\n\nApplicable refunds (if any) are processed strictly in accordance with Clause C4 of the Master Contractual Policy. Our finance desk will email you the official credit note.\n— Shloka Yatra Grievance & Finance Desk`,
  },
  CUSTOM_MESSAGE: {
    name: '13. Custom Administrative Message',
    generate: (b) =>
      `🙏 Hari Om, ${b.contactName} Ji!\n\nRegarding your Kailash Mansarovar Yatra 2027 booking (*${b.bookingReference}*):\n\n[Type your custom message here]\n\nWarm regards,\nShloka Yatra Pilgrimage Command\n+91 6366852888`,
  },
};

export default function AdminBookingDetailPage({ division = 'KAILASH' }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const backToBookingsPath =
    division === 'NEW_YATRAS'
      ? '/admin/new-yatras/bookings'
      : division === 'RETREATS'
      ? '/admin/retreats/bookings'
      : '/admin/bookings';

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Status updates
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [actionSuccess, setActionSuccess] = useState(null);

  // Offline Payment Modal State
  const [offlineModalOpen, setOfflineModalOpen] = useState(false);
  const [offlineAmount, setOfflineAmount] = useState('');
  const [offlineMode, setOfflineMode] = useState('BANK_TRANSFER');
  const [offlineRef, setOfflineRef] = useState('');
  const [offlineType, setOfflineType] = useState('REGISTRATION');
  const [offlineNotes, setOfflineNotes] = useState('');
  const [offlineSubmitting, setOfflineSubmitting] = useState(false);

  // Dedicated Offline Verification/Rejection Modal State
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [verifyAmount, setVerifyAmount] = useState('');
  const [verifyRef, setVerifyRef] = useState('');
  const [verifyNotes, setVerifyNotes] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Internal Note State
  const [noteContent, setNoteContent] = useState('');
  const [noteSubmitting, setNoteSubmitting] = useState(false);

  // WhatsApp Modal State
  const [whatsAppModalOpen, setWhatsAppModalOpen] = useState(false);
  const [selectedTemplateKey, setSelectedTemplateKey] = useState('BOOKING_RECEIVED');
  const [whatsAppMessageText, setWhatsAppMessageText] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [whatsAppSending, setWhatsAppSending] = useState(false);
  const [whatsAppLoadingLive, setWhatsAppLoadingLive] = useState(false);
  const [whatsAppLoadWarning, setWhatsAppLoadWarning] = useState(null);

  // Edit Booking Modal State
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState(null);

  // Cancel Booking Modal State
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelRefundAmount, setCancelRefundAmount] = useState('0');
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelError, setCancelError] = useState(null);

  const [allDepartures, setAllDepartures] = useState([]);

  const loadBooking = async () => {
    try {
      setLoading(true);
      setError(null);
      const [res, depRes] = await Promise.all([
        api.getAdminBookingDetail(id, division),
        api.getAdminDepartures(division).catch(() => ({ departures: [] })),
      ]);
      if (res.booking) {
        setBooking(res.booking);
        setRecipientPhone(res.booking.contactPhone || '');
        setRecipientName(res.booking.contactName || '');
        if (depRes.departures) {
          setAllDepartures(depRes.departures);
        }
        // Initial template text
        const template = WHATSAPP_TEMPLATES.BOOKING_RECEIVED;
        setWhatsAppMessageText(template.generate(res.booking));
      } else {
        throw new Error('Booking record not returned.');
      }
    } catch (err) {
      setError(err.message || 'Failed to load booking details.');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenEditModal = () => {
    setEditError(null);
    setEditForm({
      contactName: booking.contactName || '',
      contactEmail: booking.contactEmail || '',
      contactPhone: booking.contactPhone || '',
      departureId: booking.departureId || '',
      totalTravellers: booking.totalTravellers || 1,
      totalAmount: booking.totalAmount || 0,
      status: booking.status || 'CONFIRMED',
      paymentStatus: booking.paymentStatus || 'UNPAID',
      notes: booking.notes || '',
    });
    setEditModalOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e?.preventDefault();
    try {
      setEditSubmitting(true);
      setEditError(null);
      await api.updateAdminBooking(booking.id, {
        contactName: editForm.contactName.trim(),
        contactEmail: editForm.contactEmail.trim().toLowerCase(),
        contactPhone: editForm.contactPhone.trim(),
        departureId: editForm.departureId,
        totalTravellers: Number(editForm.totalTravellers) || 1,
        totalAmount: Number(editForm.totalAmount) || 0,
        status: editForm.status,
        paymentStatus: editForm.paymentStatus,
        notes: editForm.notes,
      });
      setEditModalOpen(false);
      setActionSuccess('Booking details updated successfully.');
      await loadBooking();
      setTimeout(() => setActionSuccess(null), 4000);
    } catch (err) {
      setEditError(err.message || 'Failed to update booking.');
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleAdminCancelBooking = async (e) => {
    e?.preventDefault();
    if (!cancelReason.trim()) {
      setCancelError('Please provide a cancellation reason.');
      return;
    }
    try {
      setCancelSubmitting(true);
      setCancelError(null);
      await api.cancelAdminBooking(booking.id, {
        cancellationReason: cancelReason.trim(),
        refundAmount: Number(cancelRefundAmount) || 0,
      });
      setCancelModalOpen(false);
      setActionSuccess('Booking cancelled and reserved seats released successfully.');
      await loadBooking();
      setTimeout(() => setActionSuccess(null), 4000);
    } catch (err) {
      setCancelError(err.message || 'Failed to cancel booking.');
    } finally {
      setCancelSubmitting(false);
    }
  };

  useEffect(() => {
    loadBooking();
  }, [id]);

  // Open WhatsApp Update Modal with fresh live payment & document records
  const handleOpenWhatsAppModal = async (defaultKey = 'BOOKING_RECEIVED') => {
    setSelectedTemplateKey(defaultKey);
    setWhatsAppLoadWarning(null);
    setWhatsAppLoadingLive(true);
    setWhatsAppModalOpen(true);

    try {
      const res = await api.getAdminBookingDetail(id, division);
      if (!res?.booking) {
        throw new Error('Latest booking payment and document data could not be loaded.');
      }
      const liveBooking = res.booking;
      setBooking(liveBooking);
      setRecipientPhone(liveBooking.contactPhone || '');
      setRecipientName(liveBooking.contactName || '');
      const tpl = WHATSAPP_TEMPLATES[defaultKey] || WHATSAPP_TEMPLATES.BOOKING_RECEIVED;
      setWhatsAppMessageText(tpl.generate(liveBooking));
    } catch (err) {
      setWhatsAppLoadWarning(
        err.message || 'Unable to load latest payment and document records. Please retry before sending.'
      );
      setWhatsAppMessageText('');
    } finally {
      setWhatsAppLoadingLive(false);
    }
  };

  // Handle template selection change
  const handleTemplateChange = (key) => {
    setSelectedTemplateKey(key);
    if (booking && WHATSAPP_TEMPLATES[key] && !whatsAppLoadWarning) {
      setWhatsAppMessageText(WHATSAPP_TEMPLATES[key].generate(booking));
    }
  };

  // Change Booking Status
  const handleStatusChange = async (newStatus) => {
    try {
      setStatusUpdating(true);
      await api.updateAdminBookingStatus(booking.id, { status: newStatus });
      setActionSuccess(`Booking status changed to ${newStatus}`);
      await loadBooking();
      setTimeout(() => setActionSuccess(null), 3000);
    } catch (err) {
      alert('Error updating status: ' + err.message);
    } finally {
      setStatusUpdating(false);
    }
  };

  // Change Payment Status
  const handlePaymentStatusChange = async (newPaymentStatus) => {
    try {
      setStatusUpdating(true);
      await api.updateAdminBookingStatus(booking.id, {
        status: booking.status,
        paymentStatus: newPaymentStatus,
      });
      setActionSuccess(`Payment status changed to ${newPaymentStatus}`);
      await loadBooking();
      setTimeout(() => setActionSuccess(null), 3000);
    } catch (err) {
      alert('Error updating payment status: ' + err.message);
    } finally {
      setStatusUpdating(false);
    }
  };

  // Dedicated Offline Payment Verification
  const handleVerifyOfflinePayment = async (e) => {
    e?.preventDefault();
    try {
      setActionLoading(true);
      const amt = verifyAmount ? parseInt(verifyAmount, 10) : booking.totalAmount;
      await api.verifyAdminOfflinePayment(booking.id, {
        verifiedAmount: amt,
        referenceNumber: verifyRef.trim() || `UTR-${Date.now().toString().slice(-6)}`,
        notes: verifyNotes.trim() || undefined,
      });
      setVerifyModalOpen(false);
      setActionSuccess('Offline payment verified and booking confirmed successfully.');
      await loadBooking();
      setTimeout(() => setActionSuccess(null), 4000);
    } catch (err) {
      alert('Verification failed: ' + (err.message || err));
    } finally {
      setActionLoading(false);
    }
  };

  // Dedicated Offline Payment Rejection
  const handleRejectOfflinePayment = async (e) => {
    e?.preventDefault();
    if (!rejectReason.trim()) {
      alert('Please provide a mandatory rejection reason.');
      return;
    }
    try {
      setActionLoading(true);
      await api.rejectAdminOfflinePayment(booking.id, {
        rejectionReason: rejectReason.trim(),
      });
      setRejectModalOpen(false);
      setActionSuccess('Offline payment has been rejected and status updated to REJECTED.');
      await loadBooking();
      setTimeout(() => setActionSuccess(null), 4000);
    } catch (err) {
      alert('Rejection failed: ' + (err.message || err));
    } finally {
      setActionLoading(false);
    }
  };

  // Dedicated Operational Confirm Booking
  const handleConfirmBooking = async () => {
    try {
      setStatusUpdating(true);
      await api.updateAdminBookingStatus(booking.id, { status: 'CONFIRMED' });
      setActionSuccess('Booking confirmed operationally.');
      await loadBooking();
      setTimeout(() => setActionSuccess(null), 3000);
    } catch (err) {
      alert('Failed to confirm booking: ' + (err.message || err));
    } finally {
      setStatusUpdating(false);
    }
  };

  // Add Internal Note
  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteContent.trim()) return;

    try {
      setNoteSubmitting(true);
      await api.addAdminBookingNote(booking.id, { content: noteContent.trim() });
      setNoteContent('');
      setActionSuccess('Internal note added to booking history.');
      await loadBooking();
      setTimeout(() => setActionSuccess(null), 3000);
    } catch (err) {
      alert('Error adding note: ' + err.message);
    } finally {
      setNoteSubmitting(false);
    }
  };

  // Submit Offline Payment
  const handleRecordOfflinePayment = async (e) => {
    e.preventDefault();
    const amountNum = parseInt(offlineAmount, 10);
    if (isNaN(amountNum) || amountNum <= 0) {
      alert('Please enter a valid positive payment amount in INR.');
      return;
    }
    if (!offlineRef.trim()) {
      alert('Please enter a valid reference / UTR / cheque number.');
      return;
    }

    try {
      setOfflineSubmitting(true);
      await api.recordAdminOfflinePayment({
        bookingId: booking.id,
        amount: amountNum,
        paymentMode: offlineMode,
        referenceNumber: offlineRef.trim(),
        installmentType: offlineType,
        adminNotes: offlineNotes.trim() || undefined,
      });

      setOfflineModalOpen(false);
      setOfflineAmount('');
      setOfflineRef('');
      setOfflineNotes('');
      setActionSuccess(`Offline payment of ₹${amountNum.toLocaleString('en-IN')} recorded successfully.`);
      await loadBooking();
      setTimeout(() => setActionSuccess(null), 4000);
    } catch (err) {
      alert('Failed to record offline payment: ' + err.message);
    } finally {
      setOfflineSubmitting(false);
    }
  };

  // Send WhatsApp Update via wa.me and log to DB
  const handleSendWhatsApp = async () => {
    if (!recipientPhone.trim() || !whatsAppMessageText.trim()) {
      alert('Recipient phone and message content cannot be empty.');
      return;
    }

    try {
      setWhatsAppSending(true);

      // Clean phone number: remove spaces, dashes, parentheses
      const cleanPhone = String(recipientPhone || '').replace(/[^0-9+]/g, '').replace(/^0+/, '');

      // 1. Log to backend database
      await api.sendAdminWhatsAppMessage(booking.id, {
        templateKey: selectedTemplateKey,
        recipientPhone: cleanPhone,
        recipientName: recipientName.trim() || booking.contactName,
        messageContent: whatsAppMessageText,
        status: 'CLICK_TO_CHAT',
      });

      // 2. Open WhatsApp Web or Mobile click-to-chat in new tab
      const encodedMsg = encodeURIComponent(whatsAppMessageText);
      const waUrl = `https://wa.me/${cleanPhone.replace('+', '')}?text=${encodedMsg}`;
      window.open(waUrl, '_blank');

      setWhatsAppModalOpen(false);
      setActionSuccess('WhatsApp update recorded and dispatched via click-to-chat.');
      await loadBooking();
      setTimeout(() => setActionSuccess(null), 4000);
    } catch (err) {
      alert('Failed to log WhatsApp update: ' + err.message);
    } finally {
      setWhatsAppSending(false);
    }
  };

  // Helper for safe CSV value escaping and formula injection prevention
  const safeCsv = (val) => {
    if (val === null || val === undefined) return '""';
    let str = String(val).trim();
    if (/^[=+\-@]/.test(str)) {
      str = "'" + str;
    }
    return `"${str.replace(/"/g, '""')}"`;
  };

  // Dedicated Individual Booking CSV Export
  const handleExportBookingCsv = () => {
    if (!booking) return;

    const departureDates = booking.departure?.startDate && booking.departure?.endDate
      ? `${new Date(booking.departure.startDate).toLocaleDateString()} - ${new Date(booking.departure.endDate).toLocaleDateString()}`
      : '2027 Season';

    const travellersSummary = (booking.travellers || [])
      .map(
        (t, idx) =>
          `[${idx + 1}] ${t.fullName} (Age: ${t.age || 'N/A'}, Gender: ${t.gender || 'N/A'}, Nat: ${t.nationality || 'Indian'}, Passport/ID: ${t.passportNumber || 'N/A'})`
      )
      .join('; ');

    const refIds = (booking.payments || [])
      .map((p) => p.referenceNumber || p.transactionId)
      .filter(Boolean)
      .join('; ');

    // Dossier Overview Row
    const dossierHeaders = [
      'Booking Reference / ID',
      'Devotee / Member ID',
      'Full Name',
      'Email Address',
      'Mobile Number & Country',
      'Yatra Route / Package Name',
      'Departure Batch & Dates',
      'Booking Source',
      'Booking Status',
      'Number of Travellers',
      'Complete Traveller List',
      'Total Booking Amount (INR)',
      'Amount Paid (INR)',
      'Remaining Balance (INR)',
      'Payment Method',
      'Payment Status',
      'Transaction / Reference IDs',
      'Booking Creation Date',
      'Internal Notes / Remarks',
    ];

    const dossierRow = [
      safeCsv(booking.bookingReference),
      safeCsv(booking.member?.membershipReference || booking.memberId || 'N/A'),
      safeCsv(booking.contactName),
      safeCsv(booking.contactEmail),
      safeCsv(`${booking.contactPhone} (${booking.contactCountry || 'India'})`),
      safeCsv(booking.route?.name || booking.package?.title || 'Kailash Mansarovar Parikrama Yatra 2027'),
      safeCsv(`${booking.departure?.name || 'N/A'} [${departureDates}]`),
      safeCsv(booking.bookingSource || 'WEBSITE'),
      safeCsv(booking.status),
      safeCsv(booking.totalTravellers),
      safeCsv(travellersSummary),
      safeCsv(booking.totalAmount),
      safeCsv(booking.financialSummary?.paidAmount || 0),
      safeCsv(booking.financialSummary?.remainingBalance || 0),
      safeCsv(booking.paymentMethod || 'OFFLINE'),
      safeCsv(booking.paymentStatus || 'UNPAID'),
      safeCsv(refIds || 'None'),
      safeCsv(new Date(booking.createdAt).toLocaleString()),
      safeCsv(booking.internalNotes || 'None'),
    ];

    // Granular Travellers Section
    const travellerHeaders = [
      '#',
      'Full Legal Name',
      'Age',
      'Gender',
      'Nationality',
      'Passport / Govt ID',
      'Dietary Preference',
      'Emergency Contact Name',
      'Emergency Contact Phone',
      'Document Verification Status',
    ];

    const travellerRows = (booking.travellers || []).map((t, i) => [
      safeCsv(i + 1),
      safeCsv(t.fullName),
      safeCsv(t.age),
      safeCsv(t.gender),
      safeCsv(t.nationality),
      safeCsv(t.passportNumber),
      safeCsv(t.dietaryPreference),
      safeCsv(t.emergencyContactName),
      safeCsv(t.emergencyContactPhone),
      safeCsv(t.docVerificationStatus || 'PENDING'),
    ]);

    // Granular Payments Section
    const paymentHeaders = [
      'Receipt / Payment ID',
      'Transaction ID',
      'Amount (INR)',
      'Payment Mode',
      'Payment Method',
      'Reference / UTR',
      'Installment Type',
      'Payment Status',
      'Recorded Date',
    ];

    const paymentRows = (booking.payments || []).map((p) => [
      safeCsv(p.receiptNumber || p.transactionId),
      safeCsv(p.transactionId),
      safeCsv(p.amount),
      safeCsv(p.paymentMode || 'BANK_TRANSFER'),
      safeCsv(p.paymentMethod || 'OFFLINE'),
      safeCsv(p.referenceNumber || 'N/A'),
      safeCsv(p.installmentType || 'REGISTRATION'),
      safeCsv(p.status),
      safeCsv(new Date(p.createdAt).toLocaleString()),
    ]);

    const csvLines = [
      '\uFEFF"SHLOKA YATRA 2027 - AUTHORITATIVE PILGRIMAGE BOOKING DOSSIER"',
      `"Exported On: ${new Date().toLocaleString()}"`,
      '',
      '"--- MASTER BOOKING DOSSIER ---"',
      dossierHeaders.map(safeCsv).join(','),
      dossierRow.join(','),
      '',
      '"--- REGISTERED YATRIS / PASSENGERS ---"',
      travellerHeaders.map(safeCsv).join(','),
      ...travellerRows.map((r) => r.join(',')),
      '',
      '"--- PAYMENT TRANSACTIONS & INSTALLMENTS ---"',
      paymentHeaders.map(safeCsv).join(','),
      ...paymentRows.map((r) => r.join(',')),
    ];

    const csvString = csvLines.join('\r\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `ShlokaYatra_Booking_${booking.bookingReference}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <AdminLayout division={division} title="Booking Detail" subtitle="Loading pilgrimage record...">
        <div className="py-20 text-center text-[#555555]">
          <div className="w-8 h-8 border-3 border-[#2F6FED]/30 border-t-[#2F6FED] rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm">Fetching complete booking records, payments, and travellers...</p>
        </div>
      </AdminLayout>
    );
  }

  if (error || !booking) {
    return (
      <AdminLayout division={division} title="Booking Detail" subtitle="Error Loading Record">
        <div className="bg-red-500/15 border border-red-500/30 text-red-800 p-6 rounded-2xl max-w-lg mx-auto text-center my-10">
          <AlertCircle size={32} className="mx-auto text-red-600 mb-3" />
          <h3 className="font-bold text-lg mb-1">Booking Not Found</h3>
          <p className="text-[14px] mb-4">{error || 'Unable to locate booking record.'}</p>
          <Link
            to={backToBookingsPath}
            className="px-4 py-2 bg-[#2F6FED] text-white text-[14px] font-semibold rounded-xl inline-block"
          >
            ← Back to Booking List
          </Link>
        </div>
      </AdminLayout>
    );
  }

  const { financialSummary } = booking;

  return (
    <AdminLayout
      division={division}
      title={`Booking ${booking.bookingReference}`}
      subtitle={`Devotee: ${booking.contactName} • ${booking.departure?.name}`}
    >
      <div className="space-y-6 font-body">
        {/* Success Alert */}
        {actionSuccess && (
          <div className="bg-emerald-500/20 border border-emerald-500/40 text-emerald-800 px-4 py-3 rounded-xl text-[14px] flex items-center gap-2">
            <CheckCircle size={16} className="text-emerald-700 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {/* Top Control Bar: Back, Statuses, and Quick Actions */}
        <div className="bg-white p-4 rounded-2xl border border-[#E2E5E9] flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to={backToBookingsPath}
                className="p-1.5 rounded-lg bg-[#F8F9FA] border border-[#E2E5E9] hover:bg-[#EFEFF2] text-[#111111] transition-colors shrink-0"
                title="Return to bookings table"
              >
                <ArrowLeft size={15} />
              </Link>
              <span className="font-heading font-bold text-base sm:text-lg text-[#111111] whitespace-nowrap">
                {booking.bookingReference}
              </span>
              <span
                className={`text-[12px] font-bold px-2 py-0.5 rounded-md uppercase border whitespace-nowrap ${
                  booking.bookingSource === 'MANUAL'
                    ? 'bg-amber-500/15 text-amber-700 border-amber-500/30'
                    : 'bg-blue-500/15 text-blue-700 border-blue-500/30'
                }`}
              >
                {booking.bookingSource === 'MANUAL' ? 'MANUAL' : 'WEBSITE'}
              </span>
              <span
                className={`text-[12px] font-bold px-2.5 py-0.5 rounded-full border whitespace-nowrap ${
                  booking.status === 'CONFIRMED'
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700'
                    : booking.status === 'CANCELLED'
                    ? 'bg-red-500/15 border-red-500/30 text-red-600'
                    : 'bg-amber-500/15 border-amber-500/30 text-amber-700'
                }`}
              >
                {booking.status}
              </span>
              <span
                className={`text-[12px] font-bold px-2 py-0.5 rounded-md uppercase whitespace-nowrap ${
                  booking.paymentStatus === 'PAID'
                    ? 'bg-emerald-500/15 text-emerald-700'
                    : booking.paymentStatus === 'PARTIALLY_PAID'
                    ? 'bg-cyan-500/15 text-cyan-700'
                    : 'bg-amber-500/15 text-amber-700'
                }`}
              >
                {(booking.paymentStatus || 'UNPAID').replace('_', ' ')}
              </span>
            </div>
            <p className="text-[13px] text-[#555555]">
              Submitted on {new Date(booking.createdAt).toLocaleString()}
            </p>
          </div>

          {/* Action Buttons: Status Selector, Edit, Cancel, WhatsApp, Offline Payment */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
            {/* Edit Booking Button */}
            <button
              onClick={handleOpenEditModal}
              className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Edit2 size={14} />
              <span>Edit Booking</span>
            </button>

            {/* Cancel Booking Button */}
            {booking.status !== 'CANCELLED' && (
              <button
                onClick={() => {
                  setCancelReason('');
                  setCancelRefundAmount('0');
                  setCancelError(null);
                  setCancelModalOpen(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-300 text-red-700 text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <XCircle size={14} />
                <span>Cancel Booking</span>
              </button>
            )}

            {/* WhatsApp Update Button */}
            <button
              onClick={() => handleOpenWhatsAppModal('BOOKING_RECEIVED')}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <MessageCircle size={14} />
              <span>Send WhatsApp Update</span>
            </button>

            {/* Record Offline Payment Button */}
            <button
              onClick={() => setOfflineModalOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-[#2F6FED] hover:bg-[#2557c4] text-white text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <CreditCard size={14} />
              <span>+ Record Offline Payment</span>
            </button>

            {/* Export Booking Details (CSV) Button */}
            <button
              type="button"
              onClick={handleExportBookingCsv}
              className="px-3 py-1.5 rounded-lg bg-[#F8F9FA] hover:bg-[#EFEFF2] border border-[#E2E5E9] text-[#111111] text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Download authoritative booking dossier as safe CSV"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>

            {/* Quick Booking Status Toggle */}
            <select
              value={booking.status}
              disabled={statusUpdating}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg px-2.5 py-1.5 text-[13px] font-semibold outline-none cursor-pointer"
            >
              <option value="PENDING">Status: PENDING</option>
              <option value="CONFIRMED">Status: CONFIRMED</option>
              <option value="CANCELLED">Status: CANCELLED</option>
            </select>
          </div>
        </div>

        {/* Offline Payment Management & Verification Card */}
        {(booking.paymentMethod === 'OFFLINE' || booking.paymentMethod === 'OFFLINE_TEST' || booking.paymentStatus === 'PENDING_VERIFICATION' || booking.offlinePaymentVerifiedBy || booking.offlinePaymentRejectionReason) && (
          <div className="bg-white border-2 border-[#D9A441]/40 rounded-2xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-[#E2E5E9] pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-[#D9A441]/10 border border-[#D9A441]/30 text-[#9A6F04]">
                  <CreditCard size={22} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-heading font-bold text-base text-[#111111]">
                      Offline Payment Verification Desk
                    </h3>
                    {(booking.paymentMethod === 'OFFLINE_TEST' || booking.paymentMethod === 'OFFLINE') && (
                      <span className="text-[13px] font-black px-2 py-0.5 rounded bg-amber-400 text-[#111111] uppercase tracking-wider">
                        TEST BOOKING
                      </span>
                    )}
                    <span className="text-[13px] font-bold px-2 py-0.5 rounded bg-[#D9A441]/20 text-[#9A6F04] border border-[#D9A441]/40 uppercase">
                      Offline Mode
                    </span>
                  </div>
                  <p className="text-[14px] text-[#555555] mt-0.5">
                    Devotee registered with offline payment. Verify received bank remittance, RTGS, or cash before operational clearance.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-auto">
                <span
                  className={`text-[14px] font-bold px-3 py-1 rounded-full border ${
                    booking.paymentStatus === 'PAID'
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-700'
                      : booking.paymentStatus === 'REJECTED'
                      ? 'bg-red-500/20 border-red-500/40 text-red-600'
                      : 'bg-amber-500/20 border-amber-500/40 text-amber-700'
                  }`}
                >
                  Payment Status: {booking.paymentStatus}
                </span>
                <span
                  className={`text-[14px] font-bold px-3 py-1 rounded-full border ${
                    booking.status === 'CONFIRMED'
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-700'
                      : booking.status === 'CANCELLED'
                      ? 'bg-red-500/20 border-red-500/40 text-red-600'
                      : 'bg-blue-500/20 border-blue-500/40 text-blue-700'
                  }`}
                >
                  Booking Status: {booking.status}
                </span>
              </div>
            </div>

            {/* Offline Verification Audit Info */}
            {booking.offlinePaymentVerifiedBy && (
              <div className="py-2 px-1 border-b border-slate-100 text-[14px] text-emerald-700 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#111111]">
                  <span className="text-emerald-700 font-bold mr-1">✓</span>
                  Verified by <strong className="text-[#111111]">{booking.offlinePaymentVerifiedBy}</strong> on{' '}
                  {new Date(booking.offlinePaymentVerifiedAt).toLocaleString()}
                </span>
                <span className="font-semibold text-emerald-700">Payment Cleared</span>
              </div>
            )}

            {booking.offlinePaymentRejectionReason && (
              <div className="py-2 px-1 border-b border-red-100 text-[14px] text-red-700">
                <strong>Rejection Reason:</strong> {booking.offlinePaymentRejectionReason}
              </div>
            )}

            {/* Action Buttons for Admin */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setVerifyAmount(String(booking.totalAmount));
                  setVerifyModalOpen(true);
                }}
                disabled={actionLoading || booking.paymentStatus === 'PAID' || booking.paymentStatus === 'REJECTED'}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-[14px] font-bold flex items-center gap-2 transition-all cursor-pointer shadow-md shadow-emerald-900/30"
              >
                <CheckCircle size={15} />
                <span>Verify Payment</span>
              </button>

              <button
                type="button"
                onClick={() => setRejectModalOpen(true)}
                disabled={actionLoading || booking.paymentStatus === 'REJECTED'}
                className="px-4 py-2.5 rounded-xl bg-red-600/20 hover:bg-red-600/40 text-red-600 border border-red-500/30 text-[14px] font-bold flex items-center gap-2 transition-all cursor-pointer"
              >
                ✕ Reject Payment
              </button>

              {booking.status !== 'CONFIRMED' && (
                <button
                  type="button"
                  onClick={handleConfirmBooking}
                  disabled={actionLoading || statusUpdating}
                  className="px-4 py-2.5 rounded-xl bg-[#2F6FED] hover:bg-[#2557c4] text-white text-[14px] font-bold flex items-center gap-2 transition-all cursor-pointer shadow-md shadow-blue-900/30"
                >
                  <ShieldCheck size={15} />
                  <span>Confirm Booking Operationally</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Section A & B: Devotee & Journey Details Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* Card 1: Primary Devotee Contact */}
          <div className="bg-white border border-[#E2E5E9] rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-[14px] font-bold text-[#555555] uppercase tracking-wider">
              <User size={15} className="text-[#2F6FED]" />
              <span>Primary Contact Devotee</span>
            </div>
            <div>
              <div className="text-base font-bold text-[#111111]">{booking.contactName}</div>
              <div className="text-[14px] text-[#555555]">Passport: {booking.passportType}</div>
            </div>
            <div className="pt-2 border-t border-[#E2E5E9] space-y-2 text-[14px]">
              <div className="flex items-center justify-between">
                <span className="text-[#555555]">Mobile Phone:</span>
                <div className="flex items-center gap-2">
                  <a href={`tel:${booking.contactPhone}`} className="text-[#111111] hover:underline">
                    {booking.contactPhone}
                  </a>
                  <a
                    href={`https://wa.me/${String(booking.contactPhone || '').replace(/[^0-9]/g, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1 rounded bg-emerald-500/20 text-emerald-700 hover:bg-emerald-500/30 transition-colors"
                    title="Direct WhatsApp Chat"
                  >
                    <MessageCircle size={13} />
                  </a>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[#555555]">Email Address:</span>
                <a href={`mailto:${booking.contactEmail}`} className="text-[#111111] hover:underline truncate max-w-[160px]">
                  {booking.contactEmail}
                </a>
              </div>

              {booking.notes && (
                <div className="pt-2 text-[13px] text-[#333333] bg-[#F8F9FA] p-2.5 rounded-lg border border-[#E2E5E9]">
                  <strong className="block text-[#555555] text-[13px] uppercase">Special Pilgrim Request:</strong>
                  {booking.notes}
                </div>
              )}
            </div>
          </div>

          {/* Card 2: Departure Batch & Route */}
          <div className="bg-white border border-[#E2E5E9] rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-[14px] font-bold text-[#555555] uppercase tracking-wider">
              <Calendar size={15} className="text-[#9A6F04]" />
              <span>Departure & Route</span>
            </div>
            <div>
              <div className="text-base font-bold text-[#111111]">{booking.departure?.name}</div>
              <div className="text-[14px] text-[#555555]">
                {booking.departure?.totalDays} Days Pilgrimage • {booking.totalTravellers} Yatri(s)
              </div>
            </div>
            <div className="pt-2 border-t border-[#E2E5E9] space-y-2 text-[14px]">
              <div className="flex items-center justify-between">
                <span className="text-[#555555]">Arrival Date:</span>
                <span className="text-[#111111]">
                  {new Date(booking.departure?.arrivalDate).toLocaleDateString()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#555555]">Departure Date:</span>
                <span className="text-[#111111]">
                  {new Date(booking.departure?.departureDate).toLocaleDateString()}
                </span>
              </div>
              <div className="pt-1">
                <span className="text-[#555555] block text-[13px]">Selected Package:</span>
                <span className="text-[#111111] font-medium block mt-0.5">{booking.route?.name}</span>
              </div>
            </div>
          </div>

          {/* Card 3: Financial Summary */}
          <div className="bg-white border border-[#E2E5E9] rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-[14px] font-bold text-[#555555] uppercase tracking-wider">
              <CreditCard size={15} className="text-emerald-700" />
              <span>Financial Summary</span>
            </div>
            <div>
              <div className="text-2xl font-heading font-bold text-[#111111]">
                ₹{booking.totalAmount.toLocaleString('en-IN')}
              </div>
              <div className="text-[14px] text-[#555555]">Total Package Amount (Inc. GST)</div>
            </div>
            <div className="pt-2 border-t border-[#E2E5E9] space-y-2 text-[14px]">
              <div className="flex items-center justify-between">
                <span className="text-[#555555]">Total Paid:</span>
                <span className="text-emerald-700 font-bold">
                  ₹{(financialSummary?.totalPaid || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#555555]">Balance Due:</span>
                <span className="text-amber-700 font-bold">
                  ₹{(financialSummary?.balanceDue || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[#555555]">Settlement Status:</span>
                <select
                  value={booking.paymentStatus}
                  disabled={statusUpdating}
                  onChange={(e) => handlePaymentStatusChange(e.target.value)}
                  className="bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-md px-2 py-1 text-[13px] outline-none"
                >
                  <option value="UNPAID">UNPAID</option>
                  <option value="PARTIALLY_PAID">PARTIALLY PAID</option>
                  <option value="PAID">PAID IN FULL</option>
                  <option value="REFUNDED">REFUNDED</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Section D: Registered Yatris (Devotees) Table */}
        <div className="bg-white border border-[#E2E5E9] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users size={18} className="text-[#2F6FED]" />
              <h3 className="font-heading font-bold text-base sm:text-lg text-[#111111]">
                Registered Yatris ({booking.travellers?.length || 0})
              </h3>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px] border-collapse">
              <thead>
                <tr className="bg-[#F8F9FA] text-[#555555] uppercase font-semibold border-b border-[#E2E5E9]">
                  <th className="py-3 px-3">Yatri Full Name</th>
                  <th className="py-3 px-3">Age / Gender</th>
                  <th className="py-3 px-3">Passport / ID</th>
                  <th className="py-3 px-3">Nationality</th>
                  <th className="py-3 px-3">Dietary</th>
                  <th className="py-3 px-3">Emergency Contact</th>
                  <th className="py-3 px-3 text-center">Doc Verification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5E9]">
                {(!booking.travellers || booking.travellers.length === 0) ? (
                  <tr>
                    <td colSpan={7} className="text-center py-6 text-[#555555]">
                      No travellers registered under this booking.
                    </td>
                  </tr>
                ) : (
                  booking.travellers.map((t, idx) => (
                    <tr key={t.id || idx} className="hover:bg-[#F8F9FA]">
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#111111]">
                          {t.fullName}
                          {t.isPrimary && (
                            <span className="ml-1.5 text-[13px] bg-[#2F6FED]/20 text-[#2F6FED] px-1.5 py-0.5 rounded font-normal">
                              Primary
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[#333333]">
                        {t.age} Yrs • {t.gender}
                      </td>
                      <td className="py-3 px-3 font-mono text-[#111111]">
                        {t.passportNumber}
                      </td>
                      <td className="py-3 px-3 text-[#333333]">{t.nationality}</td>
                      <td className="py-3 px-3 text-[#333333]">{t.dietaryPreference}</td>
                      <td className="py-3 px-3">
                        <div className="text-[#111111]">{t.emergencyContactName}</div>
                        <div className="text-[13px] text-[#555555]">{t.emergencyContactPhone}</div>
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[13px] font-bold ${
                            t.docVerificationStatus === 'VERIFIED'
                              ? 'bg-emerald-500/20 text-emerald-700 border border-emerald-500/40'
                              : t.docVerificationStatus === 'REJECTED'
                              ? 'bg-red-500/20 text-red-600 border border-red-500/40'
                              : 'bg-amber-500/20 text-amber-700 border border-amber-500/40'
                          }`}
                        >
                          {t.docVerificationStatus}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section D.2: Booking Documents & Compliance Register */}
        <div className="bg-white border border-[#E2E5E9] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck size={18} className="text-amber-700" />
              <h3 className="font-heading font-bold text-base sm:text-lg text-[#111111]">
                Booking Documents & Compliance Register ({booking.travellers?.length || 1} Yatris)
              </h3>
            </div>
            <span className="text-[14px] text-[#555555]">
              Official Requirements: SYPL-RISK-2027, SYPL-MED-2027, SYPL-INS-2027
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px] border-collapse">
              <thead>
                <tr className="bg-[#F8F9FA] text-[#555555] uppercase font-semibold border-b border-[#E2E5E9]">
                  <th className="py-3 px-3">Participant</th>
                  <th className="py-3 px-3">Risk Declaration (SYPL-RISK-2027)</th>
                  <th className="py-3 px-3">Medical Fitness (SYPL-MED-2027)</th>
                  <th className="py-3 px-3">Insurance Proof (SYPL-INS-2027)</th>
                  <th className="py-3 px-3 text-center">Compliance Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5E9]">
                {(booking.travellers || []).map((t) => {
                  const riskSub = (booking.documentSubmissions || []).find(
                    (s) => s.travellerId === t.id && s.documentRef === 'SYPL-RISK-2027'
                  );
                  const medSub = (booking.documentSubmissions || []).find(
                    (s) => s.travellerId === t.id && s.documentRef === 'SYPL-MED-2027'
                  );
                  const insSub = (booking.documentSubmissions || []).find(
                    (s) => s.travellerId === t.id && s.documentRef === 'SYPL-INS-2027'
                  );

                  const allAccepted =
                    riskSub?.status === 'ACCEPTED' &&
                    medSub?.status === 'ACCEPTED' &&
                    insSub?.status === 'ACCEPTED';

                  const anySubmitted = riskSub || medSub || insSub;

                  return (
                    <tr key={t.id} className="hover:bg-[#F8F9FA]">
                      <td className="py-3 px-3 font-semibold text-[#111111]">
                        <div>{t.fullName}</div>
                        <div className="text-[13px] text-[#555555] font-mono">{t.passportNumber}</div>
                      </td>

                      {/* Risk */}
                      <td className="py-3 px-3">
                        <span className={`inline-block px-2 py-0.5 rounded text-[13px] font-bold ${
                          riskSub?.status === 'ACCEPTED'
                            ? 'bg-emerald-500/20 text-emerald-700 border border-emerald-500/40'
                            : riskSub?.status === 'SUBMITTED'
                            ? 'bg-purple-500/20 text-purple-700 border border-purple-500/40'
                            : riskSub?.status === 'CLARIFICATION_REQUIRED'
                            ? 'bg-amber-500/20 text-amber-700 border border-amber-500/40'
                            : 'bg-white text-slate-600 border border-slate-300'
                        }`}>
                          {riskSub?.status || 'NOT_SUBMITTED'}
                        </span>
                        {riskSub?.signerName && (
                          <div className="text-[13px] text-[#555555] mt-0.5">Signed: {riskSub.signerName}</div>
                        )}
                      </td>

                      {/* Med */}
                      <td className="py-3 px-3">
                        <span className={`inline-block px-2 py-0.5 rounded text-[13px] font-bold ${
                          medSub?.status === 'ACCEPTED'
                            ? 'bg-emerald-500/20 text-emerald-700 border border-emerald-500/40'
                            : medSub?.status === 'SUBMITTED'
                            ? 'bg-purple-500/20 text-purple-700 border border-purple-500/40'
                            : medSub?.status === 'CLARIFICATION_REQUIRED'
                            ? 'bg-amber-500/20 text-amber-700 border border-amber-500/40'
                            : 'bg-white text-slate-600 border border-slate-300'
                        }`}>
                          {medSub?.status || 'NOT_SUBMITTED'}
                        </span>
                        {t.medicalFitnessCertified && (
                          <div className="text-[13px] text-emerald-700 mt-0.5">✓ Clinically Certified</div>
                        )}
                      </td>

                      {/* Ins */}
                      <td className="py-3 px-3">
                        <span className={`inline-block px-2 py-0.5 rounded text-[13px] font-bold ${
                          insSub?.status === 'ACCEPTED'
                            ? 'bg-emerald-500/20 text-emerald-700 border border-emerald-500/40'
                            : insSub?.status === 'SUBMITTED'
                            ? 'bg-purple-500/20 text-purple-700 border border-purple-500/40'
                            : 'bg-white text-slate-600 border border-slate-300'
                        }`}>
                          {insSub?.status || 'NOT_SUBMITTED'}
                        </span>
                        {t.insuranceProvider && (
                          <div className="text-[13px] text-[#555555] mt-0.5">{t.insuranceProvider}</div>
                        )}
                      </td>

                      {/* Overall Compliance */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span className={`inline-block px-2.5 py-1 rounded text-[13px] font-bold ${
                          allAccepted
                            ? 'bg-emerald-500/20 text-emerald-700 border border-emerald-500/40'
                            : anySubmitted
                            ? 'bg-blue-500/20 text-blue-700 border border-blue-500/40'
                            : 'bg-amber-500/20 text-amber-700 border border-amber-500/40'
                        }`}>
                          {allAccepted ? 'FULLY COMPLIANT' : anySubmitted ? 'IN REVIEW' : 'PENDING ACTION'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section E: Payment Transactions Ledger */}
        <div className="bg-white border border-[#E2E5E9] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CreditCard size={18} className="text-emerald-700" />
              <h3 className="font-heading font-bold text-base sm:text-lg text-[#111111]">
                Payment Transactions & Receipts ({booking.payments?.length || 0})
              </h3>
            </div>
            <button
              onClick={() => setOfflineModalOpen(true)}
              className="px-3 py-1.5 bg-[#2F6FED] hover:bg-[#2557c4] text-white text-[14px] font-semibold rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Plus size={14} />
              <span>Record Offline Payment</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px] border-collapse">
              <thead>
                <tr className="bg-[#F8F9FA] text-[#555555] uppercase font-semibold border-b border-[#E2E5E9]">
                  <th className="py-3 px-3">Receipt / Txn ID</th>
                  <th className="py-3 px-3">Installment Type</th>
                  <th className="py-3 px-3">Payment Mode / Method</th>
                  <th className="py-3 px-3">Reference / UTR</th>
                  <th className="py-3 px-3 text-right">Amount</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5E9]">
                {(!booking.payments || booking.payments.length === 0) ? (
                  <tr>
                    <td colSpan={7} className="text-center py-6 text-[#555555]">
                      No payment transactions recorded for this booking yet.
                    </td>
                  </tr>
                ) : (
                  booking.payments.map((p) => (
                    <tr key={p.id} className="hover:bg-[#F8F9FA]">
                      <td className="py-3 px-3">
                        <div className="font-bold text-[#111111] font-mono">{p.receiptNumber || 'N/A'}</div>
                        <div className="text-[13px] text-[#555555] font-mono">{p.transactionId}</div>
                      </td>
                      <td className="py-3 px-3 text-[#333333]">{p.installmentType}</td>
                      <td className="py-3 px-3 text-[#333333]">
                        {p.paymentMode || p.paymentMethod}
                      </td>
                      <td className="py-3 px-3 font-mono text-[#333333]">
                        {p.referenceNumber || '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-emerald-700">
                        ₹{p.amount.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[13px] font-bold ${
                            p.status === 'SUCCESS'
                              ? 'bg-emerald-500/20 text-emerald-700'
                              : 'bg-red-500/20 text-red-600'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right text-[#555555]">
                        {new Date(p.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section F & G: WhatsApp Communication History & Internal Administrative Notes */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* WhatsApp Communications History */}
          <div className="bg-white border border-[#E2E5E9] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageCircle size={18} className="text-emerald-700" />
                <h3 className="font-heading font-bold text-base text-[#111111]">
                  WhatsApp Updates History ({booking.whatsAppMessages?.length || 0})
                </h3>
              </div>
              <button
                onClick={() => handleOpenWhatsAppModal('BOOKING_RECEIVED')}
                className="text-[14px] text-emerald-700 hover:text-emerald-700 font-semibold"
              >
                + Send New Update
              </button>
            </div>

            {(!booking.whatsAppMessages || booking.whatsAppMessages.length === 0) ? (
              <div className="text-center py-8 text-[#555555] text-[14px]">
                No WhatsApp updates sent to this devotee yet.
              </div>
            ) : (
              <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {booking.whatsAppMessages.map((m) => (
                  <div key={m.id} className="bg-[#F8F9FA] border border-[#E2E5E9] rounded-xl p-3 text-[14px] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#111111]">{m.templateKey || 'Update'}</span>
                      <span className="text-[13px] text-[#555555]">
                        {new Date(m.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-[#333333] text-[13px] whitespace-pre-wrap line-clamp-3 bg-[#F8F9FA] p-2 rounded">
                      {m.messageContent}
                    </p>
                    <div className="flex justify-between items-center text-[13px] text-[#555555]">
                      <span>To: {m.recipientPhone}</span>
                      <span>By: {m.sentBy}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Internal Notes & Administrative History */}
          <div className="bg-white border border-[#E2E5E9] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <FileText size={18} className="text-[#2F6FED]" />
              <h3 className="font-heading font-bold text-base text-[#111111]">
                Internal Administrative Notes ({booking.bookingNotes?.length || 0})
              </h3>
            </div>

            {/* Note form */}
            <form onSubmit={handleAddNote} className="space-y-2">
              <textarea
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Add confidential internal note (e.g. passport courier tracking, medical clearance remarks, diet details)..."
                rows={3}
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-3 text-[14px] outline-none focus:border-[#2F6FED] transition-colors"
              />
              <button
                type="submit"
                disabled={noteSubmitting || !noteContent.trim()}
                className="px-4 py-2 bg-[#2F6FED] hover:bg-[#2557c4] disabled:opacity-40 text-white text-[14px] font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {noteSubmitting ? 'Saving Note...' : 'Save Internal Note'}
              </button>
            </form>

            {/* Notes List */}
            {(!booking.bookingNotes || booking.bookingNotes.length === 0) ? (
              <div className="text-center py-6 text-[#555555] text-[14px]">
                No internal notes recorded yet.
              </div>
            ) : (
              <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                {booking.bookingNotes.map((n) => (
                  <div key={n.id} className="bg-[#F8F9FA] border border-[#E2E5E9] rounded-xl p-3 text-[14px] space-y-1">
                    <div className="flex items-center justify-between text-[#555555] text-[13px]">
                      <span>{n.authorName || n.authorEmail}</span>
                      <span>{new Date(n.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="text-[#111111] text-[14px] whitespace-pre-wrap">{n.content}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MODAL 1: Send WhatsApp Update Modal with 13 Templates */}
      {whatsAppModalOpen && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50 backdrop-blur-xs">
          <div className="bg-white border border-[#E2E5E9] rounded-2xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E2E5E9] pb-3">
              <div className="flex items-center gap-2 text-emerald-700">
                <MessageCircle size={20} />
                <h3 className="font-heading font-bold text-base text-[#111111]">
                  Send WhatsApp Customer Update
                </h3>
              </div>
              <button
                onClick={() => setWhatsAppModalOpen(false)}
                className="text-[#555555] hover:text-[#111111] p-1"
              >
                ✕
              </button>
            </div>

            {/* Live Payment & Document Snapshot */}
            {whatsAppLoadingLive ? (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[13px] text-slate-600 flex items-center gap-2">
                <RefreshCw size={14} className="animate-spin text-emerald-700" />
                <span>Refreshing latest payment & document records...</span>
              </div>
            ) : whatsAppLoadWarning ? (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-[13px] text-amber-900 flex items-center justify-between gap-2">
                <span>{whatsAppLoadWarning}</span>
                <button
                  type="button"
                  onClick={() => handleOpenWhatsAppModal(selectedTemplateKey)}
                  className="px-2.5 py-1 rounded bg-amber-800 text-white text-xs font-semibold cursor-pointer shrink-0"
                >
                  Retry
                </button>
              </div>
            ) : (
              (() => {
                const f = getDynamicFinancials(booking);
                const d = getDynamicDocuments(booking);
                return (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[12px] grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div>
                      <span className="text-slate-500 block">Total Amount</span>
                      <strong className="text-[#111111]">{formatInr(f.totalAmount)}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Verified Paid</span>
                      <strong className="text-emerald-700">{formatInr(f.totalPaid)}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Remaining</span>
                      <strong className={f.balanceDue > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                        {formatInr(f.balanceDue)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Documents</span>
                      <strong className="text-[#111111]">
                        {d.allVerified
                          ? 'All Verified'
                          : d.allSubmitted
                          ? 'All Submitted'
                          : `${d.missing.length + d.rejected.length} Pending`}
                      </strong>
                    </div>
                  </div>
                );
              })()
            )}

            {/* Recipient Phone & Name */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[14px]">
              <div>
                <label className="block text-[#555555] mb-1 font-semibold">Devotee Mobile (WhatsApp)</label>
                <input
                  type="text"
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 outline-none font-mono"
                  placeholder="+91 9876543210"
                />
              </div>
              <div>
                <label className="block text-[#555555] mb-1 font-semibold">Devotee Name</label>
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 outline-none"
                />
              </div>
            </div>

            {/* Template Selector */}
            <div>
              <label className="block text-[#555555] text-[14px] font-semibold mb-1">
                Select Pre-Approved Template (13 Options)
              </label>
              <select
                value={selectedTemplateKey}
                onChange={(e) => handleTemplateChange(e.target.value)}
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 text-[14px] outline-none"
              >
                {Object.entries(WHATSAPP_TEMPLATES).map(([key, tpl]) => (
                  <option key={key} value={key}>
                    {tpl.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Message Body (Editable) */}
            <div>
              <label className="block text-[#555555] text-[14px] font-semibold mb-1">
                Message Content (Formatted for WhatsApp)
              </label>
              <textarea
                value={whatsAppMessageText}
                onChange={(e) => setWhatsAppMessageText(e.target.value)}
                rows={9}
                className="w-full bg-[#F8F9FA] border border-emerald-500/30 text-[#111111] font-mono rounded-xl p-3 text-[14px] leading-relaxed outline-none focus:border-emerald-500"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E2E5E9]">
              <button
                type="button"
                onClick={() => setWhatsAppModalOpen(false)}
                className="px-4 py-2 bg-[#F8F9FA] hover:bg-[#EFEFF2] text-[#111111] text-[14px] font-semibold rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSendWhatsApp}
                disabled={whatsAppSending || whatsAppLoadingLive || Boolean(whatsAppLoadWarning)}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-[14px] font-bold rounded-lg flex items-center gap-2 transition-colors cursor-pointer shadow-lg shadow-emerald-900/40"
              >
                <Send size={14} />
                <span>{whatsAppSending ? 'Logging & Dispatching...' : 'Send via WhatsApp (wa.me)'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Record Offline Payment Modal */}
      {offlineModalOpen && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50 backdrop-blur-xs">
          <form
            onSubmit={handleRecordOfflinePayment}
            className="bg-white border border-[#E2E5E9] rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#E2E5E9] pb-3">
              <div className="flex items-center gap-2 text-[#2F6FED]">
                <CreditCard size={20} />
                <h3 className="font-heading font-bold text-base text-[#111111]">
                  Record Offline Payment
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOfflineModalOpen(false)}
                className="text-[#555555] hover:text-[#111111] p-1"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="block text-[#555555] text-[14px] font-semibold mb-1">
                Payment Amount (INR) *
              </label>
              <input
                type="number"
                value={offlineAmount}
                onChange={(e) => setOfflineAmount(e.target.value)}
                placeholder="e.g. 25000"
                required
                min="1"
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 text-sm font-mono outline-none focus:border-[#2F6FED]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 text-[14px]">
              <div>
                <label className="block text-[#555555] font-semibold mb-1">Payment Mode *</label>
                <select
                  value={offlineMode}
                  onChange={(e) => setOfflineMode(e.target.value)}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 outline-none"
                >
                  <option value="BANK_TRANSFER">Bank Transfer (NEFT/RTGS)</option>
                  <option value="UPI">Direct UPI Transfer</option>
                  <option value="CHEQUE">Cheque / Demand Draft</option>
                  <option value="CASH">Cash Deposit</option>
                </select>
              </div>

              <div>
                <label className="block text-[#555555] font-semibold mb-1">Installment Type</label>
                <select
                  value={offlineType}
                  onChange={(e) => setOfflineType(e.target.value)}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 outline-none"
                >
                  <option value="REGISTRATION">Registration Deposit</option>
                  <option value="FIRST_INSTALLMENT">First 50% Installment</option>
                  <option value="FINAL_BALANCE">Final Balance</option>
                  <option value="FULL">Full Payment</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[#555555] text-[14px] font-semibold mb-1">
                Transaction / UTR / Cheque Ref Number *
              </label>
              <input
                type="text"
                value={offlineRef}
                onChange={(e) => setOfflineRef(e.target.value)}
                placeholder="e.g. UTR1234567890 or CHQ-48201"
                required
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 text-[14px] font-mono outline-none focus:border-[#2F6FED]"
              />
            </div>

            <div>
              <label className="block text-[#555555] text-[14px] font-semibold mb-1">
                Administrative Notes / Bank Details
              </label>
              <input
                type="text"
                value={offlineNotes}
                onChange={(e) => setOfflineNotes(e.target.value)}
                placeholder="e.g. Verified in ICICI Current Account statement"
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 text-[14px] outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E2E5E9]">
              <button
                type="button"
                onClick={() => setOfflineModalOpen(false)}
                className="px-4 py-2 bg-[#F8F9FA] hover:bg-[#EFEFF2] text-[#111111] text-[14px] font-semibold rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={offlineSubmitting}
                className="px-5 py-2.5 bg-[#2F6FED] hover:bg-[#2557c4] disabled:opacity-40 text-white text-[14px] font-bold rounded-lg transition-colors cursor-pointer shadow-lg shadow-[#2F6FED]/30"
              >
                {offlineSubmitting ? 'Recording Receipt...' : 'Record Payment & Issue Receipt'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 3: Verify Offline Payment Modal */}
      {verifyModalOpen && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50 backdrop-blur-xs">
          <form
            onSubmit={handleVerifyOfflinePayment}
            className="bg-white border border-emerald-500/30 rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#E2E5E9] pb-3">
              <div className="flex items-center gap-2 text-emerald-700">
                <CheckCircle size={20} />
                <h3 className="font-heading font-bold text-base text-[#111111]">
                  Verify Offline Payment
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVerifyModalOpen(false)}
                className="text-[#555555] hover:text-[#111111] p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-[14px] text-[#555555] leading-relaxed">
              Verify the bank credit for booking <strong className="text-[#111111]">{booking.bookingReference}</strong> ({booking.contactName}). This will credit the payment in the database and automatically confirm the pilgrimage booking.
            </p>

            <div>
              <label className="block text-[#555555] text-[14px] font-semibold mb-1">
                Verified Amount (INR) *
              </label>
              <input
                type="number"
                value={verifyAmount}
                onChange={(e) => setVerifyAmount(e.target.value)}
                placeholder={String(booking.totalAmount)}
                required
                min="1"
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 text-sm font-mono outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[#555555] text-[14px] font-semibold mb-1">
                Bank Remittance UTR / Reference Number
              </label>
              <input
                type="text"
                value={verifyRef}
                onChange={(e) => setVerifyRef(e.target.value)}
                placeholder="e.g. UTR-982341203"
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 text-[14px] font-mono outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[#555555] text-[14px] font-semibold mb-1">
                Verification Notes
              </label>
              <input
                type="text"
                value={verifyNotes}
                onChange={(e) => setVerifyNotes(e.target.value)}
                placeholder="e.g. Confirmed with ICICI bank statement on Nov 25"
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 text-[14px] outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E2E5E9]">
              <button
                type="button"
                onClick={() => setVerifyModalOpen(false)}
                className="px-4 py-2 bg-[#F8F9FA] hover:bg-[#EFEFF2] text-[#111111] text-[14px] font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionLoading}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-[14px] font-bold rounded-lg transition-colors cursor-pointer shadow-lg shadow-emerald-900/40"
              >
                {actionLoading ? 'Verifying...' : 'Confirm Verification & Confirm Booking'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 4: Reject Offline Payment Modal */}
      {rejectModalOpen && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50 backdrop-blur-xs">
          <form
            onSubmit={handleRejectOfflinePayment}
            className="bg-white border border-red-500/30 rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#E2E5E9] pb-3">
              <div className="flex items-center gap-2 text-red-600">
                <AlertCircle size={20} />
                <h3 className="font-heading font-bold text-base text-[#111111]">
                  Reject Offline Payment
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                className="text-[#555555] hover:text-[#111111] p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-[14px] text-[#555555] leading-relaxed">
              Are you sure you want to reject this offline payment for <strong className="text-[#111111]">{booking.bookingReference}</strong>? The devotee will be notified and the payment marked as rejected.
            </p>

            <div>
              <label className="block text-[#555555] text-[14px] font-semibold mb-1">
                Rejection Reason *
              </label>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Bank remittance not received after 5 business days, invalid UTR."
                rows={3}
                required
                className="w-full bg-[#F8F9FA] border border-red-500/30 text-[#111111] rounded-lg p-2.5 text-[14px] outline-none focus:border-red-500"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E2E5E9]">
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                className="px-4 py-2 bg-[#F8F9FA] hover:bg-[#EFEFF2] text-[#111111] text-[14px] font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionLoading}
                className="px-5 py-2.5 bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white text-[14px] font-bold rounded-lg transition-colors cursor-pointer shadow-lg shadow-red-900/40"
              >
                {actionLoading ? 'Rejecting...' : 'Confirm Payment Rejection'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 5: Edit Booking Modal */}
      {editModalOpen && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50 backdrop-blur-xs overflow-y-auto">
          <form
            onSubmit={handleEditSubmit}
            className="bg-white border border-[#E2E5E9] rounded-2xl max-w-xl w-full p-6 space-y-4 my-8 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[#E2E5E9] pb-3">
              <div className="flex items-center gap-2 text-amber-700">
                <Edit2 size={20} />
                <h3 className="font-heading font-bold text-base text-[#111111]">
                  Edit Booking Dossier — {booking.bookingReference}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="text-[#555555] hover:text-[#111111] p-1 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {editError && (
              <div className="bg-red-500/15 border border-red-500/40 text-red-700 p-3 rounded-xl text-[14px] flex items-center gap-2">
                <AlertCircle size={16} className="text-red-600 shrink-0" />
                <span>{editError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[14px]">
              <div>
                <label className="block text-[#555555] font-semibold mb-1">Devotee Full Name *</label>
                <input
                  type="text"
                  required
                  value={editForm.contactName}
                  onChange={(e) => setEditForm({ ...editForm, contactName: e.target.value })}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 outline-none focus:border-[#2F6FED]"
                />
              </div>
              <div>
                <label className="block text-[#555555] font-semibold mb-1">Contact Phone *</label>
                <input
                  type="tel"
                  required
                  value={editForm.contactPhone}
                  onChange={(e) => setEditForm({ ...editForm, contactPhone: e.target.value })}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 outline-none focus:border-[#2F6FED]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[#555555] font-semibold mb-1">Devotee Email *</label>
                <input
                  type="email"
                  required
                  value={editForm.contactEmail}
                  onChange={(e) => setEditForm({ ...editForm, contactEmail: e.target.value })}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 outline-none focus:border-[#2F6FED]"
                />
              </div>
              <div>
                <label className="block text-[#555555] font-semibold mb-1">Departure Batch *</label>
                <select
                  value={editForm.departureId}
                  onChange={(e) => setEditForm({ ...editForm, departureId: e.target.value })}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 outline-none focus:border-[#2F6FED]"
                >
                  {allDepartures.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} {d.availableSeats !== undefined ? `(${d.availableSeats} avail)` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#555555] font-semibold mb-1">Number of Travellers (Seats) *</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={editForm.totalTravellers}
                  onChange={(e) => setEditForm({ ...editForm, totalTravellers: e.target.value })}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 outline-none focus:border-[#2F6FED]"
                />
              </div>
              <div>
                <label className="block text-[#555555] font-semibold mb-1">Total Package Amount (₹) *</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={editForm.totalAmount}
                  onChange={(e) => setEditForm({ ...editForm, totalAmount: e.target.value })}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 font-bold outline-none focus:border-[#2F6FED]"
                />
              </div>
              <div>
                <label className="block text-[#555555] font-semibold mb-1">Booking Status</label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 outline-none focus:border-[#2F6FED]"
                >
                  <option value="CONFIRMED">CONFIRMED (Reserves Seats)</option>
                  <option value="PENDING_CONFIRMATION">PENDING CONFIRMATION</option>
                  <option value="PENDING">PENDING</option>
                  <option value="CANCELLED">CANCELLED (Releases Seats)</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[#555555] font-semibold mb-1">Payment Status</label>
                <select
                  value={editForm.paymentStatus}
                  onChange={(e) => setEditForm({ ...editForm, paymentStatus: e.target.value })}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 outline-none focus:border-[#2F6FED]"
                >
                  <option value="UNPAID">UNPAID</option>
                  <option value="PARTIALLY_PAID">PARTIALLY PAID</option>
                  <option value="PAID">FULLY PAID</option>
                  <option value="PENDING_VERIFICATION">PENDING VERIFICATION</option>
                  <option value="REFUNDED">REFUNDED</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[#555555] font-semibold mb-1">Admin Notes / Remarks</label>
                <textarea
                  rows={2}
                  value={editForm.notes}
                  onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 outline-none focus:border-[#2F6FED] resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E2E5E9]">
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="px-4 py-2 bg-[#F8F9FA] hover:bg-[#EFEFF2] text-[#111111] text-[14px] font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editSubmitting}
                className="px-5 py-2.5 bg-[#2F6FED] hover:bg-[#2557c4] disabled:opacity-40 text-white text-[14px] font-bold rounded-lg transition-colors cursor-pointer shadow-lg shadow-[#2F6FED]/40"
              >
                {editSubmitting ? 'Saving Changes...' : 'Save Changes & Sync Seats'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 6: Cancel Booking Modal */}
      {cancelModalOpen && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50 backdrop-blur-xs">
          <form
            onSubmit={handleAdminCancelBooking}
            className="bg-white border border-red-500/40 rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#E2E5E9] pb-3">
              <div className="flex items-center gap-2 text-red-600">
                <XCircle size={20} />
                <h3 className="font-heading font-bold text-base text-[#111111]">
                  Cancel Pilgrimage Booking
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCancelModalOpen(false)}
                className="text-[#555555] hover:text-[#111111] p-1 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {cancelError && (
              <div className="bg-red-500/15 border border-red-500/40 text-red-700 p-3 rounded-xl text-[14px] flex items-center gap-2">
                <AlertCircle size={16} className="text-red-600 shrink-0" />
                <span>{cancelError}</span>
              </div>
            )}

            <div className="bg-red-500/10 border border-red-500/30 p-3 rounded-xl text-[14px] text-red-800 space-y-1">
              <p className="font-bold">Important Operational Notice:</p>
              <p>
                Cancelling <strong className="text-[#111111]">{booking.bookingReference}</strong> will immediately release its <strong className="text-[#111111]">{booking.totalTravellers} allocated seat(s)</strong> back to <strong className="text-[#111111]">{booking.departure?.name}</strong>.
              </p>
            </div>

            <div className="space-y-3 text-[14px]">
              <div>
                <label className="block text-[#555555] font-semibold mb-1">
                  Cancellation Reason *
                </label>
                <textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g. Devotee requested cancellation due to medical or personal reasons."
                  rows={3}
                  required
                  className="w-full bg-[#F8F9FA] border border-red-500/30 text-[#111111] rounded-lg p-2.5 text-[14px] outline-none focus:border-red-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-[#555555] font-semibold mb-1">
                  Refund Amount to Record (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={cancelRefundAmount}
                  onChange={(e) => setCancelRefundAmount(e.target.value)}
                  placeholder="0"
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 text-[14px] font-mono outline-none focus:border-[#2F6FED]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E2E5E9]">
              <button
                type="button"
                onClick={() => setCancelModalOpen(false)}
                className="px-4 py-2 bg-[#F8F9FA] hover:bg-[#EFEFF2] text-[#111111] text-[14px] font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={cancelSubmitting}
                className="px-5 py-2.5 bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white text-[14px] font-bold rounded-lg transition-colors cursor-pointer shadow-lg shadow-red-900/40"
              >
                {cancelSubmitting ? 'Cancelling...' : 'Confirm Cancellation & Release Seats'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminLayout>
  );
}
