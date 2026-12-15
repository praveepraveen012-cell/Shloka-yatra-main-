import crypto from 'node:crypto';

/**
 * Provider-Independent Payment Gateway Adapter Architecture
 *
 * The client has not yet provided live payment gateway credentials, API docs,
 * or webhook specifications. This service defines the contract that any future
 * provider (e.g., Razorpay, Cashfree, PayU, Stripe) must implement, while
 * isolating a clearly labeled MockPaymentProvider strictly for local dev/test.
 */

export function isTestEnvironment() {
  return (
    process.env.NODE_ENV === 'test' ||
    process.env.npm_lifecycle_event === 'test' ||
    (process.argv[1] && process.argv[1].includes('test'))
  );
}

export function isMockModeAllowed() {
  if (process.env.NODE_ENV === 'production') {
    return false;
  }
  const mode = (process.env.PAYMENT_GATEWAY_MODE || 'mock').toLowerCase();
  return mode === 'mock' || mode === 'sandbox' || isTestEnvironment();
}

export function isLiveGatewayConfigured() {
  return Boolean(
    process.env.PAYMENT_GATEWAY_PROVIDER &&
      process.env.PAYMENT_GATEWAY_KEY_ID &&
      process.env.PAYMENT_GATEWAY_KEY_SECRET &&
      !process.env.PAYMENT_GATEWAY_KEY_ID.toLowerCase().includes('placeholder') &&
      !process.env.PAYMENT_GATEWAY_KEY_SECRET.toLowerCase().includes('placeholder')
  );
}

/**
 * Mock Payment Provider — strictly for local development & automated tests.
 * Never active in production. All transactions are prefixed and labeled TEST.
 */
class MockPaymentProvider {
  constructor() {
    this.providerName = 'MOCK_TEST_GATEWAY';
    this.isMock = true;
  }

  async createOrder({ booking, amount, currency, installmentType }) {
    if (process.env.NODE_ENV === 'production') {
      throw Object.assign(
        new Error('Mock payment provider is strictly prohibited in production.'),
        { statusCode: 403 }
      );
    }

    const orderId = `TEST_ORD_${Date.now()}_${crypto.randomInt(1000, 9999)}`;
    return {
      orderId,
      gatewayOrderId: orderId,
      provider: this.providerName,
      isMockTest: true,
      amount,
      currency: currency || booking.currency || 'INR',
      installmentType,
      environmentNotice:
        'TEST MODE ONLY: Simulated mock payment transaction. Not a genuine payment gateway charge.',
    };
  }

  async verifyPayment({ storedOrder, requestedOutcome = 'SUCCESS' }) {
    if (process.env.NODE_ENV === 'production') {
      throw Object.assign(
        new Error('Mock payment verification is strictly prohibited in production.'),
        { statusCode: 403 }
      );
    }

    const normalizedOutcome = String(requestedOutcome || 'SUCCESS').toUpperCase();
    if (!['SUCCESS', 'FAILED', 'CANCELLED'].includes(normalizedOutcome)) {
      throw Object.assign(new Error('Invalid mock payment outcome.'), { statusCode: 400 });
    }

    return {
      verified: normalizedOutcome === 'SUCCESS',
      outcome: normalizedOutcome,
      provider: this.providerName,
      isMockTest: true,
      gatewayReference: `TEST_TXN_${storedOrder.transactionId}`,
      authoritativeAmount: storedOrder.amount,
      metadata: {
        isMockTest: true,
        label: 'TEST_TRANSACTION_NOT_GENUINE_GATEWAY',
        simulatedOutcome: normalizedOutcome,
        verifiedAt: new Date().toISOString(),
      },
    };
  }

  verifyWebhookSignature() {
    // Mock provider never accepts unauthenticated external webhooks
    return { valid: false, reason: 'Mock provider does not process external webhooks.' };
  }

  async initiateRefund() {
    throw Object.assign(
      new Error('Mock provider does not execute live gateway refunds. Use admin refund workflow.'),
      { statusCode: 501 }
    );
  }
}

/**
 * Unconfigured Live Gateway Adapter — fails closed until client supplies
 * real payment gateway API credentials, docs, and webhook signature spec.
 */
class UnconfiguredGatewayProvider {
  constructor() {
    this.providerName = 'UNCONFIGURED_LIVE_GATEWAY';
    this.isMock = false;
  }

  async createOrder() {
    throw Object.assign(
      new Error(
        'Online payment gateway is not yet configured. Please use the offline payment option or contact support.'
      ),
      { statusCode: 503 }
    );
  }

  async verifyPayment() {
    throw Object.assign(
      new Error('Online payment verification is unavailable until a payment gateway is configured.'),
      { statusCode: 503 }
    );
  }

  verifyWebhookSignature() {
    return {
      valid: false,
      reason: 'Payment gateway webhook verification is not configured.',
    };
  }

  async initiateRefund() {
    throw Object.assign(
      new Error('Online gateway refunds are unavailable until a payment gateway is configured.'),
      { statusCode: 503 }
    );
  }
}

export function getPaymentProvider() {
  if (process.env.NODE_ENV !== 'production' && isMockModeAllowed()) {
    return new MockPaymentProvider();
  }
  return new UnconfiguredGatewayProvider();
}

export function getGatewayCapabilities() {
  const mockActive = process.env.NODE_ENV !== 'production' && isMockModeAllowed();
  const liveConfigured = isLiveGatewayConfigured();
  const onlinePaymentsAvailable =
    (mockActive || liveConfigured) && process.env.ENABLE_ONLINE_PAYMENTS !== 'false';
  const offlinePaymentAvailable =
    process.env.ENABLE_OFFLINE_TEST_PAYMENT === 'true' ||
    (process.env.NODE_ENV !== 'production' && process.env.ENABLE_OFFLINE_TEST_PAYMENT !== 'false');

  return {
    onlinePaymentsAvailable,
    offlinePaymentAvailable,
    gatewayMode: process.env.NODE_ENV === 'production' ? (liveConfigured ? 'live' : 'unconfigured') : (mockActive ? 'mock_test' : 'unconfigured'),
    isMockTestMode: mockActive,
    liveGatewayConfigured: liveConfigured,
    unavailableNotice: onlinePaymentsAvailable
      ? null
      : 'Online payment is currently unavailable. The payment gateway integration has not yet been configured. Please use the available offline payment option or contact our support team.',
  };
}
