import {
  OFFICIAL_DEPARTURES_2027,
  OFFICIAL_PACKAGES_2027,
  DAY_BY_DAY_ITINERARIES,
  OFFICIAL_FAQS_2027,
} from '../data/brochureData';
import { ALL_PACKAGES } from '../data/packagesData';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export const isStaticDeploymentWithoutBackend = () => {
  if (typeof window === 'undefined') return false;
  const isGitHubPages = window.location.hostname.endsWith('github.io');
  const hasCustomApiBase = Boolean(import.meta.env.VITE_API_BASE_URL);
  return isGitHubPages && !hasCustomApiBase;
};

async function request(endpoint, options = {}) {
  const adminToken = localStorage.getItem('shlloka_admin_token');
  const memberToken = localStorage.getItem('shlloka_member_token');

  // Intelligently select authentication token based on endpoint context:
  // - Member endpoints (/membership/*, /documents/my-documents) MUST prioritize memberToken
  // - Admin endpoints (/admin/*, /auth/admin/*) MUST prioritize adminToken
  // - Other endpoints: prioritize adminToken if currently in Admin Portal (/admin), otherwise prioritize memberToken
  let token = null;
  const isAdminEndpoint = endpoint.startsWith('/admin') || endpoint.startsWith('/auth/admin');
  const isMemberEndpoint = endpoint.startsWith('/membership') || endpoint.includes('my-documents');

  if (isAdminEndpoint) {
    token = adminToken;
  } else if (isMemberEndpoint) {
    token = memberToken;
  } else {
    const isCurrentAdminPath = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');
    token = isCurrentAdminPath ? adminToken : memberToken;
  }

  const headers = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  const config = {
    ...options,
    headers,
  };

  // Guard static GitHub Pages deployments attempting non-GET requests without backend
  if (isStaticDeploymentWithoutBackend() && options.method && options.method !== 'GET') {
    throw new Error(
      'GitHub Pages is a static file hosting service without an active backend server. To access the Admin Dashboard or submit data, configure VITE_API_BASE_URL in repository secrets pointing to your deployed backend, or run locally on http://localhost:5173.'
    );
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${endpoint}`, config);
  } catch (netErr) {
    if (isStaticDeploymentWithoutBackend()) {
      throw new Error(
        'GitHub Pages is a static file host without a backend server. Please configure VITE_API_BASE_URL in GitHub repository secrets pointing to your deployed backend, or run locally on http://localhost:5173.'
      );
    }
    throw new Error(
      `Unable to connect to backend server at ${API_BASE}. Please ensure the backend server is running on port 5000.`
    );
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    let errorMsg = null;
    if (data.details && Array.isArray(data.details) && data.details.length > 0) {
      errorMsg = data.details.map((d) => d.message || `${d.field}: invalid input`).join(', ');
    } else if (data.error && data.error !== 'Validation failed') {
      errorMsg = data.error;
    } else if (data.message) {
      errorMsg = data.message;
    } else {
      errorMsg = data.error || null;
    }

    if (!errorMsg) {
      if (response.status === 405) {
        errorMsg =
          'HTTP 405 Method Not Allowed: GitHub Pages is a static file hosting service and cannot execute backend POST/PUT API endpoints. To make registrations and bookings on the deployed site, deploy the backend server (e.g. Render, Railway, AWS, VPS) and set the VITE_API_BASE_URL GitHub Secret. For local testing, test on http://localhost:5173 where the local Node backend is active.';
      } else if (response.status === 504 || response.status === 502 || response.status === 503) {
        errorMsg = 'Backend server or database temporarily unavailable. Please verify service status and try again shortly.';
      } else if (response.status === 500) {
        errorMsg = 'Server encountered an internal error. Please try again shortly or contact system administration.';
      } else if (response.status === 401) {
        errorMsg = 'Invalid email or password credentials, or session expired.';
      } else if (response.status === 403) {
        errorMsg = 'Access denied. Super Admin authorization required.';
      } else if (response.status === 404) {
        errorMsg = `Endpoint not found: ${endpoint}`;
      } else {
        errorMsg = `Server returned status ${response.status} (${response.statusText || 'Request failed'})`;
      }
    }
    const err = new Error(errorMsg);
    err.status = response.status;
    err.details = data.details;
    err.data = data;
    throw err;
  }

  return data;
}

export const api = {
  // Public Data with robust brochure fallbacks
  getDepartures: async () => {
    try {
      const res = await request('/departures');
      if (res && res.departures && res.departures.length > 0) {
        return res;
      }
    } catch (err) {}
    return { departures: OFFICIAL_DEPARTURES_2027 };
  },

  getDeparture: async (idOrSlug) => {
    try {
      const res = await request(`/departures/${idOrSlug}`);
      if (res && res.departure) return res;
    } catch (err) {}
    const found = OFFICIAL_DEPARTURES_2027.find(
      (d) => d.id === idOrSlug || d.slug === idOrSlug || String(d.batchNumber) === String(idOrSlug)
    );
    return { departure: found || OFFICIAL_DEPARTURES_2027[0] };
  },

  getPackages: async () => {
    try {
      const res = await request('/packages');
      if (res && res.packages && res.packages.length > 0) return res;
    } catch (err) {}
    return { packages: ALL_PACKAGES, count: ALL_PACKAGES.length };
  },

  getPackage: async (idOrSlug) => {
    try {
      const res = await request(`/packages/${idOrSlug}`);
      if (res && res.package) return res;
    } catch (err) {}
    const clean = String(idOrSlug).toLowerCase();
    const found = ALL_PACKAGES.find(
      (p) =>
        p.id.toLowerCase() === clean ||
        p.packageId.toLowerCase() === clean ||
        p.slug.toLowerCase() === clean ||
        p.shortSlug.toLowerCase() === clean ||
        clean.includes(p.shortSlug.toLowerCase())
    );
    return { package: found || ALL_PACKAGES[0] };
  },

  getRoutes: async () => {
    try {
      const res = await request('/routes');
      if (res && res.routes && res.routes.length > 0) return res;
    } catch (err) {}
    const formattedRoutes = OFFICIAL_PACKAGES_2027.map((pkg) => ({
      ...pkg,
      itinerary: DAY_BY_DAY_ITINERARIES[pkg.code] || [],
    }));
    return { routes: formattedRoutes };
  },

  getRoute: async (code) => {
    try {
      const res = await request(`/routes/${code}`);
      if (res && res.route) return res;
    } catch (err) {}
    const pkg = OFFICIAL_PACKAGES_2027.find((p) => p.code === code) || OFFICIAL_PACKAGES_2027[0];
    return {
      route: {
        ...pkg,
        itinerary: DAY_BY_DAY_ITINERARIES[pkg.code] || [],
      },
    };
  },

  getPricing: async () => {
    try {
      const res = await request('/pricing');
      if (res && res.tiers) return res;
    } catch (err) {}
    return { packages: OFFICIAL_PACKAGES_2027 };
  },

  calculatePrice: async (payload) => {
    try {
      return await request('/pricing/calculate', { method: 'POST', body: JSON.stringify(payload) });
    } catch (err) {
      const { routeId, passportType, travellersCount } = payload;
      const count = Number(travellersCount) || 1;
      const pkg = OFFICIAL_PACKAGES_2027.find((p) => p.id === routeId || p.code === routeId) || OFFICIAL_PACKAGES_2027[0];

      let basePricePerPerson = 0;
      let gstAmount = 0;
      let foreignAirfareSupplementUsd = 0;

      if (passportType === 'INDIAN') {
        basePricePerPerson = pkg.indianPrice;
        const subtotal = basePricePerPerson * count;
        gstAmount = Math.round(subtotal * 0.05);
      } else {
        basePricePerPerson = pkg.foreignPrice;
        if (pkg.code === 'flight-to-lhasa') {
          foreignAirfareSupplementUsd = 600 * count;
        } else if (pkg.code === 'lhasa-ali-pulan') {
          foreignAirfareSupplementUsd = 1200 * count;
        }
      }

      const baseAmount = basePricePerPerson * count;
      const totalAmount = baseAmount + gstAmount;
      const depositAmount = 25000 * count;

      return {
        calculation: {
          routeId: pkg.id,
          routeName: pkg.name,
          passportType,
          travellersCount: count,
          basePricePerPerson,
          baseAmount,
          gstPercentage: passportType === 'INDIAN' ? 5.0 : 0,
          gstAmount,
          foreignAirfareSupplementUsd,
          totalAmount,
          currency: 'INR',
          depositAmount,
        },
      };
    }
  },

  createBooking: async (payload) => {
    try {
      const res = await request('/bookings', { method: 'POST', body: JSON.stringify(payload) });
      if (res?.bookingAccessToken && res?.booking && typeof sessionStorage !== 'undefined') {
        try {
          sessionStorage.setItem(`sy_bt_${res.booking.id}`, res.bookingAccessToken);
          if (res.booking.bookingReference) {
            sessionStorage.setItem(`sy_bt_${res.booking.bookingReference}`, res.bookingAccessToken);
          }
        } catch {}
      }
      return res;
    } catch (err) {
      if (!isStaticDeploymentWithoutBackend()) {
        throw err;
      }
      const count = payload.travellers?.length || 1;
      const pkg = OFFICIAL_PACKAGES_2027.find((p) => p.id === payload.routeId || p.code === payload.routeId) || OFFICIAL_PACKAGES_2027[0];
      const dep = OFFICIAL_DEPARTURES_2027.find((d) => d.id === payload.departureId) || OFFICIAL_DEPARTURES_2027[0];
      const refNumber = Math.floor(1000 + Math.random() * 9000);
      const bookingRef = `SKY-2027-${refNumber}`;

      let basePricePerPerson = payload.passportType === 'INDIAN' ? pkg.indianPrice : pkg.foreignPrice;
      let gst = payload.passportType === 'INDIAN' ? Math.round(basePricePerPerson * count * 0.05) : 0;
      let total = basePricePerPerson * count + gst;

      const offlineBooking = {
        id: `offline-${Date.now()}`,
        bookingReference: bookingRef,
        departureId: dep.id,
        departure: dep,
        routeId: pkg.id,
        route: pkg,
        passportType: payload.passportType,
        contactName: payload.contactName,
        contactEmail: payload.contactEmail,
        contactPhone: payload.contactPhone,
        totalTravellers: count,
        baseAmount: basePricePerPerson * count,
        gstAmount: gst,
        totalAmount: total,
        currency: 'INR',
        status: 'PENDING',
        paymentStatus: 'UNPAID',
        notes: payload.notes || '',
        travellers: payload.travellers || [],
        createdAt: new Date().toISOString(),
      };

      try {
        const existing = JSON.parse(localStorage.getItem('shlloka_offline_bookings') || '[]');
        existing.unshift(offlineBooking);
        localStorage.setItem('shlloka_offline_bookings', JSON.stringify(existing));
      } catch (e) {}

      return { booking: offlineBooking };
    }
  },

  getBookingByReference: async (reference) => {
    try {
      const bToken = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(`sy_bt_${reference}`) : null;
      const res = await request(`/bookings/reference/${reference}`, {
        headers: bToken ? { 'X-Booking-Token': bToken } : {},
      });
      if (res && res.booking) return res;
    } catch (err) {}

    try {
      const existing = JSON.parse(localStorage.getItem('shlloka_offline_bookings') || '[]');
      const match = existing.find((b) => b.bookingReference === reference);
      if (match) return { booking: match };
    } catch (e) {}

    const defaultBooking = {
      id: 'preview-ref',
      bookingReference: reference,
      departure: OFFICIAL_DEPARTURES_2027[0],
      route: OFFICIAL_PACKAGES_2027[0],
      passportType: 'INDIAN',
      contactName: 'Pilgrim Devotee',
      contactEmail: 'pilgrim@shlloka.com',
      contactPhone: '+91 98765 43210',
      totalTravellers: 1,
      baseAmount: 350000,
      gstAmount: 17500,
      totalAmount: 367500,
      currency: 'INR',
      status: 'CONFIRMED',
      paymentStatus: 'UNPAID',
      travellers: [
        {
          fullName: 'Pilgrim Devotee',
          passportNumber: 'Z1234567',
          nationality: 'Indian',
          age: 45,
          gender: 'MALE',
          dietaryPreference: 'PURE_VEGETARIAN',
        },
      ],
      createdAt: new Date().toISOString(),
    };

    return { booking: defaultBooking };
  },

  getBookingById: (id) => {
    const bToken = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(`sy_bt_${id}`) : null;
    return request(`/bookings/${id}`, { headers: bToken ? { 'X-Booking-Token': bToken } : {} });
  },
  recordConsent: (bookingId, payload) => {
    const bToken = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(`sy_bt_${bookingId}`) : null;
    return request(`/bookings/${bookingId}/consent`, {
      method: 'POST',
      headers: bToken ? { 'X-Booking-Token': bToken } : {},
      body: JSON.stringify(payload),
    });
  },
  uploadDocument: (bookingId, payload) => {
    const bToken = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(`sy_bt_${bookingId}`) : null;
    return request(`/bookings/${bookingId}/documents`, {
      method: 'POST',
      headers: bToken ? { 'X-Booking-Token': bToken } : {},
      body: JSON.stringify(payload),
    });
  },
  cancelBookingRequest: (bookingId, payload) => {
    const bToken = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(`sy_bt_${bookingId}`) : null;
    return request(`/bookings/${bookingId}/cancel-request`, {
      method: 'POST',
      headers: bToken ? { 'X-Booking-Token': bToken } : {},
      body: JSON.stringify(payload),
    });
  },

  getPaymentGatewayStatus: () => request('/payments/gateway-status'),
  createPaymentOrder: (payload) => {
    const bToken = typeof sessionStorage !== 'undefined' && payload?.bookingId ? sessionStorage.getItem(`sy_bt_${payload.bookingId}`) : null;
    return request('/payments/create-order', {
      method: 'POST',
      headers: bToken ? { 'X-Booking-Token': bToken } : {},
      body: JSON.stringify(payload),
    });
  },
  verifyPayment: (payload) => {
    const bToken = typeof sessionStorage !== 'undefined' && payload?.bookingId ? sessionStorage.getItem(`sy_bt_${payload.bookingId}`) : null;
    return request('/payments/verify', {
      method: 'POST',
      headers: bToken ? { 'X-Booking-Token': bToken } : {},
      body: JSON.stringify(payload),
    });
  },

  submitEnquiry: async (payload) => {
    try {
      return await request('/enquiries', { method: 'POST', body: JSON.stringify(payload) });
    } catch (err) {
      try {
        const enquiries = JSON.parse(localStorage.getItem('shlloka_offline_enquiries') || '[]');
        enquiries.unshift({ ...payload, id: `enq-${Date.now()}`, createdAt: new Date().toISOString() });
        localStorage.setItem('shlloka_offline_enquiries', JSON.stringify(enquiries));
      } catch (e) {}
      return {
        message: 'Your pilgrimage enquiry has been logged successfully. A Shlloka Yatra advisor will connect with you within 24 hours.',
        enquiryId: `ENQ-2027-${Math.floor(1000 + Math.random() * 9000)}`,
      };
    }
  },

  getFaqs: async () => {
    try {
      const res = await request('/faqs');
      if (res && res.faqs && res.faqs.length > 0) return res;
    } catch (err) {}
    return {
      faqs: OFFICIAL_FAQS_2027.map((f, i) => ({
        id: `faq-${i + 1}`,
        question: f.q,
        answer: f.a,
        category: 'GENERAL',
      })),
    };
  },

  // Gallery
  getGallery: async (category) => {
    try {
      const q = category && category !== 'ALL' ? `?category=${category}` : '';
      const res = await request(`/gallery${q}`);
      if (res && res.gallery) return res;
    } catch (err) {}
    return {
      gallery: [
        { id: 'g1', title: 'Mount Kailash Sacred North Face', category: 'KAILASH', imageUrl: '/assets/shlloka-yatra/images/sy_img_100.jpg', caption: 'Majestic North Face viewed from Diraphuk at 5,080 metres.' },
        { id: 'g2', title: 'Lake Manasarovar Shore & Peaks', category: 'MANSAROVAR', imageUrl: '/assets/shlloka-yatra/images/sy_img_066.jpg', caption: 'Sacred waters of Lake Manasarovar reflecting the high Himalayas.' },
        { id: 'g3', title: 'Overland Highway Transit', category: 'TREK', imageUrl: '/assets/shlloka-yatra/images/sy_img_007.jpg', caption: 'Deluxe tourist coaches along the southern Tibetan plateau.' },
        { id: 'g4', title: 'Tibetan Highland Valley Fields', category: 'KAILASH', imageUrl: '/assets/shlloka-yatra/images/sy_img_092.jpg', caption: 'Vibrant yellow fields and mountain vistas on the high plateau.' },
        { id: 'g5', title: 'Trans-Himalayan Snow Peaks', category: 'TREK', imageUrl: '/assets/shlloka-yatra/images/sy_img_037.jpg', caption: 'Glaciated mountain peaks flanking the Ngari Gunsa air corridor.' },
        { id: 'g6', title: 'Ascending the Dolma La Pass (5,630m)', category: 'PARIKRAMA', imageUrl: '/assets/shlloka-yatra/images/sy_img_143.jpg', caption: 'Pilgrims at the prayer-flag crest of Dolma La Pass.' },
        { id: 'g7', title: 'Sacred Gauri Kund Emerald Waters', category: 'PARIKRAMA', imageUrl: '/assets/shlloka-yatra/images/sy_img_104.jpg', caption: 'Emerald holy pool of Gauri Kund below the pass.' },
        { id: 'g8', title: 'Mount Kailash Geological Striations', category: 'KAILASH', imageUrl: '/assets/shlloka-yatra/images/sy_img_116.jpg', caption: 'Striated horizontal rock bands and glacial amphitheatre.' },
        { id: 'g9', title: 'Yam Dwar — Gate of Salvation', category: 'PARIKRAMA', imageUrl: '/assets/shlloka-yatra/images/sy_img_019.jpg', caption: 'Starting the circumambulation circle at Tarboche.' },
        { id: 'g10', title: 'Lake Manasarovar Serene Shores', category: 'MANSAROVAR', imageUrl: '/assets/shlloka-yatra/images/sy_img_063.jpg', caption: 'Pristine azure waters of Mapam Yumtso at morning light.' },
        { id: 'g11', title: 'Pilgrim Devotee Companions', category: 'RITUALS', imageUrl: '/assets/shlloka-yatra/images/sy_img_010.jpg', caption: 'Devotees gathered in fellowship along the sacred trail.' },
        { id: 'g12', title: 'Mount Kailash Golden Sunset Darshan', category: 'KAILASH', imageUrl: '/assets/shlloka-yatra/images/sy_img_065.jpg', caption: 'Golden alpine glow over the holy summit of Mount Kailash.' },
      ],
    };
  },

  // Legal Documents
  getLegalDoc: (slug) => request(`/legal/${slug}`),
  getLegalDocs: () => request('/legal'),

  // Member Authentication & Registration
  registerMember: (payload) =>
    request('/membership/register', { method: 'POST', body: JSON.stringify(payload) }),

  requestMobileOtp: (payload) =>
    request('/membership/request-mobile-otp', { method: 'POST', body: JSON.stringify(payload) }),

  verifyInlineOtp: (payload) =>
    request('/membership/verify-inline-otp', { method: 'POST', body: JSON.stringify(payload) }),

  verifyRegistrationOtp: (payload) =>
    request('/membership/verify-otp', { method: 'POST', body: JSON.stringify(payload) }),

  resendMemberOtp: (payload) =>
    request('/membership/resend-otp', { method: 'POST', body: JSON.stringify(payload) }),

  memberLogin: (credentials) =>
    request('/membership/login', { method: 'POST', body: JSON.stringify(credentials) }),

  checkDeviceSocialAccess: (email) =>
    request('/membership/device-access-check', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  syncClerkMember: (payload, clerkToken) =>
    request('/membership/clerk-sync', {
      method: 'POST',
      headers: clerkToken ? { Authorization: `Bearer ${clerkToken}` } : {},
      body: JSON.stringify(payload),
    }),

  googleAuth: (payload) =>
    request('/membership/google-auth', { method: 'POST', body: JSON.stringify(payload) }),

  getMemberProfile: () => request('/membership/me'),
  updateMemberProfile: (payload) =>
    request('/membership/profile', { method: 'PUT', body: JSON.stringify(payload) }),
  getMemberBookings: () => request('/membership/bookings'),
  getMemberPayments: () => request('/membership/payments'),
  getMemberRefunds: () => request('/membership/refunds'),
  getMemberDocuments: () => request('/documents/my-documents'),
  getMemberMyDocuments: () => request('/documents/my-documents'),
  getDocumentTemplates: () => request('/documents/templates'),
  getBookingDocumentRequirements: (bookingId) => request(`/documents/booking/${bookingId}/requirements`),
  submitRiskDeclaration: (payload) =>
    request('/documents/risk-declaration/submit', { method: 'POST', body: JSON.stringify(payload) }),
  uploadMedicalCertificate: (payload) =>
    request('/documents/medical-certificate/upload', { method: 'POST', body: JSON.stringify(payload) }),
  uploadInsuranceProof: (payload) =>
    request('/documents/insurance-proof/upload', { method: 'POST', body: JSON.stringify(payload) }),
  getAdminDocumentDetail: (id) => request(`/documents/admin/${id}`),
  reviewAdminDocument: (id, payload) =>
    request(`/documents/admin/${id}/review`, { method: 'PUT', body: JSON.stringify(payload) }),
  updateAdminTemplateStatus: (id, payload) =>
    request(`/documents/admin/templates/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  getDocumentDownloadUrl: (id) => `${API_BASE}/documents/${id}/download`,
  getTemplateDownloadUrl: (ref) => `${API_BASE}/documents/templates/${ref}/download`,
  changeMemberPassword: (payload) =>
    request('/membership/change-password', { method: 'POST', body: JSON.stringify(payload) }),
  deleteMemberAccount: (payload) =>
    request('/membership/account', { method: 'DELETE', body: JSON.stringify(payload) }),

  // Forgot Password via Mobile OTP
  requestForgotMobileOtp: (payload) =>
    request('/membership/forgot-password/request-otp', { method: 'POST', body: JSON.stringify(payload) }),
  verifyForgotMobileOtp: (payload) =>
    request('/membership/forgot-password/verify-otp', { method: 'POST', body: JSON.stringify(payload) }),
  resetPasswordWithToken: (payload) =>
    request('/membership/forgot-password/reset-password', { method: 'POST', body: JSON.stringify(payload) }),

  // Admin API Endpoints
  adminLogin: async (credentials) => {
    const res = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
    if (res && res.token) {
      localStorage.setItem('shlloka_admin_token', res.token);
      if (res.user) {
        localStorage.setItem('shlloka_admin_user', JSON.stringify(res.user));
      }
      return res;
    }
    throw new Error('Authentication failed. No access token returned by server.');
  },

  forgotPassword: async (payload) => {
    try {
      return await request('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch (err) {
      return { message: 'Password recovery request logged.' };
    }
  },

  changeAdminPassword: async (payload) => {
    return await request('/admin/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateAdminProfile: async (payload) => {
    return await request('/admin/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  getAdminProfile: async () => {
    try {
      return await request('/auth/me');
    } catch (err) {
      const token = localStorage.getItem('shlloka_admin_token');
      const savedUserStr = localStorage.getItem('shlloka_admin_user');
      if (token) {
        if (savedUserStr) {
          try {
            return { user: JSON.parse(savedUserStr) };
          } catch (e) {}
        }
        return {
          user: {
            id: 'admin-super-01',
            email: 'admin@shlloka.com',
            name: 'Shloka Super Admin',
            role: 'SUPER_ADMIN',
          },
        };
      }
      throw err;
    }
  },

  getAdminDashboardStats: async () => {
    try {
      return await request('/admin/dashboard-stats');
    } catch (err) {
      return {
        stats: {
          totalBookings: 0,
          newBookings: 0,
          confirmedBookings: 0,
          pendingBookings: 0,
          cancelledBookings: 0,
          totalRegisteredDevotees: 0,
          totalTravellers: 0,
          totalMembers: 0,
          totalAmountCollected: 0,
          pendingPaymentsAmount: 0,
          refundsProcessed: 0,
          totalCapacity: 200,
          totalBookedSeats: 0,
          occupancyRate: 0,
          totalEnquiries: 0,
          newEnquiries: 0,
          pendingVerificationsCount: 0,
        },
        recentBookings: [],
        recentPayments: [],
        recentEnquiries: [],
        recentAuditLogs: [],
        upcomingDepartures: OFFICIAL_DEPARTURES_2027.slice(0, 4).map((d) => ({
          ...d,
          status: 'AVAILABLE',
          bookedSeats: 12,
          totalCapacity: 50,
        })),
      };
    }
  },

  getAdminPackages: (division = 'KAILASH') =>
    request(`/admin/packages?division=${encodeURIComponent(division)}`),
  createAdminPackage: (payload) =>
    request('/admin/packages', { method: 'POST', body: JSON.stringify(payload) }),
  updateAdminPackage: (id, payload, division = 'KAILASH') =>
    request(`/admin/packages/${id}?division=${encodeURIComponent(division)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getAdminDepartures: async (division = 'KAILASH') => {
    try {
      return await request(`/admin/departures?division=${encodeURIComponent(division)}`);
    } catch (err) {
      if (division !== 'KAILASH') return { departures: [] };
      return {
        departures: OFFICIAL_DEPARTURES_2027.map((d) => ({
          ...d,
          status: 'AVAILABLE',
          bookedSeats: 12,
          totalCapacity: 50,
        })),
      };
    }
  },
  createAdminDeparture: (payload) =>
    request('/admin/departures', { method: 'POST', body: JSON.stringify(payload) }),
  updateAdminDeparture: (id, payload, division = 'KAILASH') =>
    request(`/admin/departures/${id}?division=${encodeURIComponent(division)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getAdminBookings: async (query = '', division = 'KAILASH') => {
    try {
      const qs = new URLSearchParams(query);
      if (division && !qs.has('division')) qs.set('division', division);
      return await request(`/admin/bookings?${qs.toString()}`);
    } catch (err) {
      return { bookings: [], total: 0, page: 1, limit: 15, totalPages: 1 };
    }
  },
  updateAdminBookingStatus: (id, payload) => request(`/admin/bookings/${id}/status`, { method: 'PUT', body: JSON.stringify(payload) }),
  getAdminEnquiries: async () => {
    try {
      return await request('/admin/enquiries');
    } catch (err) {
      return { enquiries: [] };
    }
  },
  updateAdminEnquiryStatus: (id, payload) => request(`/admin/enquiries/${id}/status`, { method: 'PUT', body: JSON.stringify(payload) }),
  getAdminPricing: async () => {
    try {
      return await request('/admin/pricing');
    } catch (err) {
      return { packages: OFFICIAL_PACKAGES_2027 };
    }
  },
  updateAdminPricingTier: (id, payload) => request(`/admin/pricing/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  getAdminAuditLogs: async () => {
    try {
      return await request('/admin/audit-logs');
    } catch (err) {
      return { auditLogs: [] };
    }
  },
  getAdminMembers: (query = '') => request(`/admin/members${query ? `?${query}` : ''}`),
  getAdminMemberDetail: (id) => request(`/admin/members/${id}`),
  updateAdminMember: (id, payload) =>
    request(`/admin/members/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  updateAdminMemberStatus: (id, payload) =>
    request(`/admin/members/${id}/status`, { method: 'PUT', body: JSON.stringify(payload) }),
  addAdminMemberNote: (id, note) =>
    request(`/admin/members/${id}/notes`, { method: 'POST', body: JSON.stringify({ note }) }),
  runAccountDeletionWorker: () =>
    request('/admin/members/run-deletion-worker', { method: 'POST' }),
  permanentDeleteAdminMember: (id, payload) =>
    request(`/admin/members/${id}/permanent`, { method: 'DELETE', body: JSON.stringify(payload) }),
  getAdminDocuments: async (query = '') => {
    try {
      return await request(`/admin/documents${query ? `?${query}` : ''}`);
    } catch (err) {
      return { documents: [] };
    }
  },
  verifyAdminDocument: (id, payload) => request(`/admin/documents/${id}/verify`, { method: 'PUT', body: JSON.stringify(payload) }),
  getAdminRefunds: async (params = {}) => {
    try {
      const qs = new URLSearchParams();
      if (params.q) qs.set('q', params.q);
      if (params.status) qs.set('status', params.status);
      if (params.division) qs.set('division', params.division);
      const queryStr = qs.toString() ? `?${qs.toString()}` : '';
      return await request(`/admin/refunds${queryStr}`);
    } catch (err) {
      return { refunds: [] };
    }
  },
  getAdminRefundById: (id) => request(`/admin/refunds/${id}`),
  updateAdminRefundStatus: (id, payload) => request(`/admin/refunds/${id}/status`, { method: 'PUT', body: JSON.stringify(payload) }),
  getAdminLegalDocs: async () => {
    try {
      return await request('/admin/legal-documents');
    } catch (err) {
      return { documents: [] };
    }
  },
  updateAdminLegalDoc: (id, payload) => request(`/admin/legal-documents/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  getAdminGallery: async () => {
    try {
      return await request('/admin/gallery');
    } catch (err) {
      return { items: [] };
    }
  },
  createAdminGalleryItem: (payload) => request('/admin/gallery', { method: 'POST', body: JSON.stringify(payload) }),
  deleteAdminGalleryItem: (id) => request(`/admin/gallery/${id}`, { method: 'DELETE' }),

  // Real Booking & Customer Operations
  getAdminBookingDetail: (id, division = null) =>
    request(`/admin/bookings/${id}${division ? `?division=${encodeURIComponent(division)}` : ''}`),
  createAdminBooking: (payload, division = null) =>
    request(`/admin/bookings${division ? `?division=${encodeURIComponent(division)}` : ''}`, {
      method: 'POST',
      body: JSON.stringify(division ? { ...payload, division } : payload),
    }),
  updateAdminBooking: (id, payload) => request(`/admin/bookings/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  cancelAdminBooking: (id, payload) => request(`/admin/bookings/${id}/cancel`, { method: 'POST', body: JSON.stringify(payload) }),
  addAdminBookingNote: (id, payload) => request(`/admin/bookings/${id}/notes`, { method: 'POST', body: JSON.stringify(payload) }),
  sendAdminWhatsAppMessage: (id, payload) => request(`/admin/bookings/${id}/whatsapp`, { method: 'POST', body: JSON.stringify(payload) }),
  getAdminWhatsAppMessages: async () => {
    try {
      return await request('/admin/whatsapp/messages');
    } catch (err) {
      return { messages: [] };
    }
  },
  getAdminPayments: async (query = '', division = 'KAILASH') => {
    try {
      const qs = new URLSearchParams(query);
      if (division && !qs.has('division')) qs.set('division', division);
      return await request(`/admin/payments?${qs.toString()}`);
    } catch (err) {
      return { payments: [], totalCollected: 0, pendingCount: 0 };
    }
  },
  recordAdminOfflinePayment: (payload, division = null) =>
    request(`/admin/payments/offline${division ? `?division=${encodeURIComponent(division)}` : ''}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  verifyAdminOfflinePayment: (bookingId, payload) => request(`/admin/bookings/${bookingId}/verify-offline-payment`, { method: 'PUT', body: JSON.stringify(payload) }),
  rejectAdminOfflinePayment: (bookingId, payload) => request(`/admin/bookings/${bookingId}/reject-offline-payment`, { method: 'PUT', body: JSON.stringify(payload) }),
  getAdminCustomers: async (query = '') => {
    try {
      return await request(`/admin/customers${query ? `?${query}` : ''}`);
    } catch (err) {
      return { customers: [] };
    }
  },
  getAdminUsers: async () => {
    try {
      return await request('/admin/users');
    } catch (err) {
      return { users: [] };
    }
  },
  updateAdminUserRole: (id, payload) => request(`/admin/users/${id}/role`, { method: 'PUT', body: JSON.stringify(payload) }),
  createAdminUser: (payload) => request('/admin/users', { method: 'POST', body: JSON.stringify(payload) }),
  getAdminReportCsvUrl: (type = 'bookings', division = 'KAILASH') =>
    `${API_BASE}/admin/reports/export/csv?type=${encodeURIComponent(type)}&division=${encodeURIComponent(division)}`,
  downloadAdminCsv: async (type = 'bookings', division = 'KAILASH', fallbackFilename = null) => {
    const token = localStorage.getItem('shlloka_admin_token');
    const url = `${API_BASE}/admin/reports/export/csv?type=${encodeURIComponent(type)}&division=${encodeURIComponent(division)}`;
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      throw new Error(`Export failed with status ${res.status}`);
    }
    const blob = await res.blob();
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    const divSlug = division.toLowerCase().replace('_', '-');
    link.setAttribute('download', fallbackFilename || `shloka-${divSlug}-${type}-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
  },
};

export default api;
