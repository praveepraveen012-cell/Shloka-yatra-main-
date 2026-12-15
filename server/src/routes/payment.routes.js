import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import prisma from '../prisma.js';
import { optionalUserOrMember } from '../middleware/auth.js';
import { verifyBookingAccessToken } from '../config/jwt.js';
import { sendBookingNotificationEmails } from '../services/email.service.js';
import {
  getPaymentProvider,
  getGatewayCapabilities,
  isLiveGatewayConfigured,
} from '../services/paymentGateway.service.js';

const router = Router();

const createOrderSchema = z.object({
  bookingId: z.string().min(1, 'Booking ID is required'),
  installmentType: z
    .enum(['REGISTRATION', 'FIRST_INSTALLMENT', 'FINAL_BALANCE', 'FULL'])
    .default('REGISTRATION'),
  idempotencyKey: z.string().max(128).optional(),
  bookingAccessToken: z.string().optional(),
});

const verifyPaymentSchema = z
  .object({
    bookingId: z.string().min(1, 'Booking ID is required'),
    orderId: z.string().min(1).optional(),
    transactionId: z.string().optional(),
    paymentId: z.string().optional(),
    paymentMethod: z.string().default('MOCK_TEST_GATEWAY'),
    method: z.string().optional(),
    signature: z.string().optional(),
    simulatedOutcome: z.enum(['SUCCESS', 'FAILED', 'CANCELLED']).optional(),
    bookingAccessToken: z.string().optional(),
  })
  .transform((data) => ({
    bookingId: data.bookingId,
    orderId: data.orderId || data.transactionId || null,
    transactionId: data.transactionId || data.paymentId || data.orderId || null,
    paymentMethod: data.method || data.paymentMethod || 'MOCK_TEST_GATEWAY',
    signature: data.signature || null,
    simulatedOutcome: data.simulatedOutcome || 'SUCCESS',
    bookingAccessToken: data.bookingAccessToken || null,
  }));

function isAuthorizedForBooking(req, booking, bodyToken = null) {
  if (req.isAdmin) return { authorized: true };
  if (req.member) {
    const isOwner =
      booking.memberId === req.member.id ||
      booking.contactEmail.toLowerCase() === req.member.email.toLowerCase();
    return isOwner
      ? { authorized: true }
      : { authorized: false, status: 403, error: 'Access denied: You do not own this booking.' };
  }
  const token = req.headers['x-booking-token'] || bodyToken;
  if (token && verifyBookingAccessToken(String(token), booking)) {
    return { authorized: true };
  }
  return {
    authorized: false,
    status: 401,
    error: 'Authentication or valid booking access token required.',
  };
}

export function isPaymentGatewayConfigured() {
  return isLiveGatewayConfigured();
}

// GET /api/payments/gateway-status
router.get('/gateway-status', (req, res) => {
  res.json(getGatewayCapabilities());
});

// POST /api/payments/create-order
router.post('/create-order', optionalUserOrMember, async (req, res, next) => {
  try {
    const capabilities = getGatewayCapabilities();
    if (!capabilities.onlinePaymentsAvailable) {
      return res.status(503).json({
        error: capabilities.unavailableNotice,
      });
    }

    const { bookingId, installmentType, idempotencyKey, bookingAccessToken } =
      createOrderSchema.parse(req.body);

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        departure: true,
        route: true,
        payments: { where: { status: 'SUCCESS' } },
      },
    });

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const authCheck = isAuthorizedForBooking(req, booking, bookingAccessToken);
    if (!authCheck.authorized) {
      return res.status(authCheck.status).json({ error: authCheck.error });
    }

    if (booking.status === 'CANCELLED') {
      return res.status(400).json({ error: 'Cannot process payment for a cancelled booking' });
    }

    const totalPaidSoFar = booking.payments.reduce((sum, p) => sum + p.amount, 0);
    const remainingBalance = Math.max(0, booking.totalAmount - totalPaidSoFar);

    if (remainingBalance <= 0) {
      return res.status(400).json({ error: 'This booking is already fully paid.' });
    }

    // Authoritative backend payable amount calculation (never trust frontend amounts)
    let amountToCharge = 0;
    const registrationDepositPerPerson = 25000;
    const totalRegistrationDeposit = registrationDepositPerPerson * booking.totalTravellers;

    if (installmentType === 'REGISTRATION') {
      amountToCharge = Math.min(totalRegistrationDeposit, remainingBalance);
    } else if (installmentType === 'FIRST_INSTALLMENT') {
      const halfPackage = Math.round(booking.totalAmount * 0.5);
      amountToCharge = Math.min(Math.max(0, halfPackage - totalPaidSoFar), remainingBalance);
    } else if (installmentType === 'FINAL_BALANCE' || installmentType === 'FULL') {
      amountToCharge = remainingBalance;
    }

    if (amountToCharge <= 0) {
      return res.status(400).json({ error: 'Calculated payable amount must be greater than zero.' });
    }

    // Idempotency check: reuse existing PENDING order if same idempotencyKey provided
    if (idempotencyKey) {
      const existingPending = await prisma.payment.findUnique({
        where: { transactionId: idempotencyKey },
      });
      if (existingPending && existingPending.bookingId === booking.id && existingPending.status === 'PENDING') {
        return res.json({
          order: {
            orderId: existingPending.transactionId,
            gatewayOrderId: existingPending.transactionId,
            bookingId: booking.id,
            bookingReference: booking.bookingReference,
            amount: existingPending.amount,
            currency: existingPending.currency,
            installmentType: existingPending.installmentType,
            totalAmount: booking.totalAmount,
            totalPaidSoFar,
            remainingAfterPayment: Math.max(0, remainingBalance - existingPending.amount),
            isMockTest: capabilities.isMockTestMode,
            provider: existingPending.paymentMethod,
          },
        });
      }
    }

    const provider = getPaymentProvider();
    const providerOrder = await provider.createOrder({
      booking,
      amount: amountToCharge,
      currency: booking.currency,
      installmentType,
    });

    const orderTxId = idempotencyKey || providerOrder.orderId;

    // Persist authoritative PENDING order record in the payment ledger
    await prisma.payment.create({
      data: {
        bookingId: booking.id,
        division: booking.division || 'KAILASH',
        transactionId: orderTxId,
        installmentType,
        paymentMethod: provider.providerName,
        paymentMode: provider.isMock ? 'MOCK_TEST' : 'GATEWAY',
        amount: amountToCharge,
        currency: booking.currency || 'INR',
        status: 'PENDING',
        webhookVerified: false,
        gatewayResponse: JSON.stringify({
          createdAt: new Date().toISOString(),
          isMockTest: provider.isMock,
          provider: provider.providerName,
          label: provider.isMock ? 'TEST_ORDER_NOT_GENUINE_GATEWAY' : 'GATEWAY_ORDER',
        }),
      },
    });

    const orderPayload = {
      orderId: orderTxId,
      gatewayOrderId: orderTxId,
      bookingId: booking.id,
      bookingReference: booking.bookingReference,
      amount: amountToCharge,
      currency: booking.currency,
      installmentType,
      totalAmount: booking.totalAmount,
      totalPaidSoFar,
      remainingAfterPayment: Math.max(0, remainingBalance - amountToCharge),
      isMockTest: provider.isMock,
      isSandbox: provider.isMock,
      provider: provider.providerName,
      environmentNotice: providerOrder.environmentNotice,
    };

    res.json({ order: orderPayload });
  } catch (error) {
    next(error);
  }
});

// POST /api/payments/verify
router.post('/verify', optionalUserOrMember, async (req, res, next) => {
  try {
    const capabilities = getGatewayCapabilities();
    if (!capabilities.onlinePaymentsAvailable) {
      return res.status(503).json({
        error: capabilities.unavailableNotice,
      });
    }

    const {
      bookingId,
      orderId,
      transactionId,
      signature,
      simulatedOutcome,
      bookingAccessToken,
    } = verifyPaymentSchema.parse(req.body);

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        departure: true,
        route: true,
        payments: { where: { status: 'SUCCESS' } },
      },
    });

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const authCheck = isAuthorizedForBooking(req, booking, bookingAccessToken);
    if (!authCheck.authorized) {
      return res.status(authCheck.status).json({ error: authCheck.error });
    }

    if (booking.status === 'CANCELLED') {
      return res.status(400).json({ error: 'Cannot verify payment for a cancelled booking.' });
    }

    const lookupOrderId = orderId || transactionId;
    if (!lookupOrderId) {
      return res.status(400).json({ error: 'Server-issued orderId is required for payment verification.' });
    }

    // Look up the authoritative server-created order in the payment ledger
    const storedOrder = await prisma.payment.findUnique({
      where: { transactionId: lookupOrderId },
    });

    if (!storedOrder || storedOrder.bookingId !== booking.id) {
      return res.status(400).json({
        error: 'Invalid or unknown payment order reference for this booking.',
      });
    }

    // Idempotent handling if already SUCCESS
    if (storedOrder.status === 'SUCCESS') {
      return res.json({
        message: 'Payment already verified and recorded',
        payment: storedOrder,
        booking,
        receipt: {
          receiptNumber: storedOrder.receiptNumber,
          bookingReference: booking.bookingReference,
          contactName: booking.contactName,
          contactEmail: booking.contactEmail,
          amountPaid: storedOrder.amount,
          currency: booking.currency,
          status: 'SUCCESS',
          isMockTest: storedOrder.paymentMode === 'MOCK_TEST',
          date: storedOrder.createdAt,
        },
      });
    }

    // Prevent invalid state transitions from terminal failure/cancellation states
    if (storedOrder.status !== 'PENDING') {
      return res.status(400).json({
        error: `Invalid payment state transition: order is already ${storedOrder.status}.`,
      });
    }

    const provider = getPaymentProvider();
    const verification = await provider.verifyPayment({
      booking,
      storedOrder,
      transactionId,
      signature,
      requestedOutcome: simulatedOutcome,
    });

    // Handle FAILED or CANCELLED payment outcomes cleanly without confirming booking
    if (!verification.verified) {
      const terminalStatus = verification.outcome === 'CANCELLED' ? 'CANCELLED' : 'FAILED';
      const failedPayment = await prisma.payment.update({
        where: { id: storedOrder.id },
        data: {
          status: terminalStatus,
          webhookVerified: false,
          gatewayResponse: JSON.stringify(verification.metadata),
        },
      });

      await prisma.auditLog.create({
        data: {
          userEmail: booking.contactEmail,
          action: `PAYMENT_${terminalStatus}`,
          entity: 'PAYMENT',
          entityId: failedPayment.id,
          details: JSON.stringify({
            orderId: lookupOrderId,
            outcome: terminalStatus,
            isMockTest: verification.isMockTest,
          }),
          ipAddress: req.ip,
        },
      });

      return res.status(400).json({
        error: `Payment ${terminalStatus.toLowerCase()}. Booking remains unpaid.`,
        payment: failedPayment,
      });
    }

    const totalPaidBefore = booking.payments.reduce((sum, p) => sum + p.amount, 0);
    const balanceRemaining = Math.max(0, booking.totalAmount - totalPaidBefore);
    const paymentAmount = Math.min(verification.authoritativeAmount, balanceRemaining);

    if (paymentAmount <= 0) {
      return res.status(400).json({ error: 'Booking has no remaining payable balance.' });
    }

    const newTotalPaid = totalPaidBefore + paymentAmount;
    const isNowFullyPaid = newTotalPaid >= booking.totalAmount;
    const receiptPrefix = verification.isMockTest ? 'TEST-REC-2027' : 'REC-2027';
    const receiptNumber = `${receiptPrefix}-${crypto.randomInt(10000, 99999)}`;

    const updated = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.update({
        where: { id: storedOrder.id },
        data: {
          installmentType: isNowFullyPaid
            ? 'FULL'
            : totalPaidBefore === 0
            ? 'REGISTRATION'
            : storedOrder.installmentType,
          receiptNumber,
          paymentMethod: verification.provider,
          paymentMode: verification.isMockTest ? 'MOCK_TEST' : 'GATEWAY',
          amount: paymentAmount,
          status: 'SUCCESS',
          webhookVerified: !verification.isMockTest,
          gatewayResponse: JSON.stringify(verification.metadata),
        },
      });

      const updatedBooking = await tx.booking.update({
        where: { id: booking.id },
        data: {
          paymentStatus: isNowFullyPaid ? 'PAID' : 'PARTIALLY_PAID',
          status: 'CONFIRMED',
        },
        include: {
          departure: true,
          route: true,
          travellers: true,
          payments: true,
        },
      });

      const departure = await tx.departure.findUnique({ where: { id: booking.departureId } });
      if (departure) {
        const activeTravellersCount = await tx.booking.aggregate({
          where: {
            departureId: departure.id,
            status: { in: ['CONFIRMED', 'PENDING', 'PENDING_CONFIRMATION'] },
          },
          _sum: { totalTravellers: true },
        });
        const totalBookedSeats = activeTravellersCount._sum.totalTravellers || departure.bookedSeats;
        let departureStatus = departure.status;
        if (totalBookedSeats >= departure.totalCapacity) {
          departureStatus = 'SOLD_OUT';
        } else if (departure.totalCapacity - totalBookedSeats <= 5) {
          departureStatus = 'FAST_FILLING';
        }
        await tx.departure.update({
          where: { id: departure.id },
          data: {
            bookedSeats: Math.min(departure.totalCapacity, totalBookedSeats),
            status: departureStatus,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          userEmail: booking.contactEmail,
          action: verification.isMockTest ? 'MOCK_TEST_PAYMENT_VERIFIED' : 'PAYMENT_VERIFIED',
          entity: 'PAYMENT',
          entityId: payment.id,
          details: JSON.stringify({
            orderId: lookupOrderId,
            receiptNumber,
            amount: paymentAmount,
            isNowFullyPaid,
            isMockTest: verification.isMockTest,
          }),
          ipAddress: req.ip,
        },
      });

      return { payment, booking: updatedBooking };
    });

    await sendBookingNotificationEmails(updated.booking.id, {
      eventType: 'PAYMENT_UPDATED',
      eventKey: updated.payment.id,
    }).catch(() => {});

    res.json({
      message: verification.isMockTest
        ? 'Mock TEST payment recorded (not a genuine live gateway transaction)'
        : 'Payment verified and credited successfully',
      payment: updated.payment,
      booking: updated.booking,
      receipt: {
        receiptNumber,
        bookingReference: booking.bookingReference,
        contactName: booking.contactName,
        contactEmail: booking.contactEmail,
        route: booking.route.name,
        departureBatch: booking.departure.name,
        amountPaid: paymentAmount,
        currency: booking.currency,
        totalPaidToDate: newTotalPaid,
        outstandingBalance: Math.max(0, booking.totalAmount - newTotalPaid),
        status: 'SUCCESS',
        isMockTest: verification.isMockTest,
        date: new Date().toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/payments/webhook — fails closed until a live payment gateway adapter is configured
router.post('/webhook', async (req, res) => {
  const provider = getPaymentProvider();
  const check = provider.verifyWebhookSignature(req);
  if (!check.valid) {
    return res.status(provider.isMock ? 403 : 503).json({
      error: check.reason || 'Webhook signature verification failed or gateway is not configured.',
    });
  }
  return res.status(503).json({ error: 'Live payment gateway webhook handler not yet configured.' });
});

export default router;
