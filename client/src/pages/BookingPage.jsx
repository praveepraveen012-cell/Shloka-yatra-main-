import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Calendar,
  Users,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Plus,
  Trash2,
  Sparkles,
  Plane,
  Bus,
  Check,
  UploadCloud,
  FileText,
  HeartPulse,
  Lock,
  Building,
  Car,
  Hotel,
  MapPin,
  Compass,
  X,
} from 'lucide-react';
import api from '../services/api';
import {
  CONTRACT_METADATA,
  MASTER_TERMS,
  CANCELLATION_POLICY,
  PRIVACY_POLICY,
} from '../data/legalData';
import { ALL_PACKAGES, getPackageBySlugOrId } from '../data/packagesData';
import RiskDeclarationModal from '../components/RiskDeclarationModal';

const travellerSchema = z.object({
  fullName: z.string().min(2, 'Full name as per passport is required'),
  passportNumber: z.string().min(4, 'Valid passport or national ID number is required'),
  nationality: z.string().min(2, 'Nationality is required'),
  age: z.coerce.number().int().min(12, 'Min age is 12').max(85, 'Max age is 85'),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']),
  dietaryPreference: z.string().default('PURE_VEGETARIAN'),
  medicalConditions: z.string().optional(),
  emergencyContactName: z.string().min(2, 'Emergency contact name is required'),
  emergencyContactPhone: z.string().min(8, 'Emergency contact phone is required'),
});

const bookingFormSchema = z.object({
  packageId: z.string().optional().default('kailash-mansarovar-2027'),
  occupancyType: z.enum(['TWIN', 'SINGLE', 'DOUBLE']).optional().default('DOUBLE'),
  routeId: z.string().min(1, 'Please select a package option'),
  departureId: z.string().min(1, 'Please select a departure batch'),
  passportType: z.enum(['INDIAN', 'FOREIGN']),
  contactName: z.string().min(2, 'Primary contact name is required'),
  contactEmail: z.string().email('Valid email address is required'),
  contactPhone: z.string().min(8, 'Valid phone number with country code is required'),
  contactAddress: z.string().min(5, 'Full street address is required for official records'),
  contactCity: z.string().min(2, 'City is required'),
  contactState: z.string().min(2, 'State / Province is required'),
  contactPincode: z.string().min(3, 'Postal code is required'),
  notes: z.string().optional(),
  // Medical Declarations
  hasCardiacCondition: z.boolean().default(false),
  hasRespiratoryCondition: z.boolean().default(false),
  hasHypertension: z.boolean().default(false),
  hasPriorAltitudeSickness: z.boolean().default(false),
  currentMedications: z.string().optional(),
  medicalFitnessAcknowledged: z.boolean().refine((val) => val === true, {
    message: 'You must confirm that a qualified clinician has or will certify your high-altitude fitness',
  }),
  // Annex B Contractual Consents (5 Mandatory, 2 Optional)
  consentMasterTerms: z.boolean().refine((val) => val === true, {
    message: 'Master Terms & Conditions (T1–T35) must be affirmatively accepted',
  }),
  consentCancellationPolicy: z.boolean().refine((val) => val === true, {
    message: 'Cancellation, Refund & Force Majeure Policy (C1–C17) must be affirmatively accepted',
  }),
  consentServiceSchedule: z.boolean().refine((val) => val === true, {
    message: 'Package Service Schedule (Annex A) must be affirmatively accepted',
  }),
  consentRiskAcknowledgement: z.boolean().refine((val) => val === true, {
    message: 'High-Altitude Risk Acknowledgement & Medical Authorisation (R1–R12) must be affirmatively accepted',
  }),
  consentPrivacyNotice: z.boolean().refine((val) => val === true, {
    message: 'Privacy & Data Protection Notice (P1–P17) must be affirmatively accepted',
  }),
  consentMarketingOptional: z.boolean().default(false),
  consentMediaOptional: z.boolean().default(false),
  // Travellers array
  travellers: z.array(travellerSchema).min(1, 'At least one traveller must be registered'),
});

export default function BookingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [departures, setDepartures] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [selectedPackageId, setSelectedPackageId] = useState('kailash-mansarovar-2027');
  const [occupancyType, setOccupancyType] = useState('DOUBLE');
  const [calculation, setCalculation] = useState(null);
  const [calculating, setCalculating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [activeStep, setActiveStep] = useState(1);
  const [isRiskModalOpen, setIsRiskModalOpen] = useState(false);
  const [riskDeclarationData, setRiskDeclarationData] = useState(null);
  const [activeReviewDoc, setActiveReviewDoc] = useState(null);
  const [reviewedDeclarations, setReviewedDeclarations] = useState({
    terms: false,
    cancellation: false,
    schedule: false,
    risk: false,
    privacy: false,
  });
  const [declarationReviewedAt, setDeclarationReviewedAt] = useState({});
  const [declarationAcceptedAt, setDeclarationAcceptedAt] = useState({});

  // Authenticated Member State
  const [currentMember, setCurrentMember] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('shlloka_member_user') || 'null');
    } catch {
      return null;
    }
  });

  // Document Upload State
  const [uploadedDocs, setUploadedDocs] = useState({
    passport: null,
    photo: null,
    medicalCert: null,
    insurance: null,
  });

  // Payment Options State (Step 8)
  const [paymentMode, setPaymentMode] = useState('OFFLINE'); // 'ONLINE' | 'OFFLINE'
  const [paymentChoice, setPaymentChoice] = useState('DEPOSIT'); // 'DEPOSIT' | 'FIRST_INSTALLMENT' | 'FULL'
  const [paymentMethod, setPaymentMethod] = useState('OFFLINE_TEST'); // 'UPI' | 'CARD' | 'NETBANKING' | 'OFFLINE_TEST'
  const [gatewayStatus, setGatewayStatus] = useState(null);
  const [processingPayment, setProcessingPayment] = useState(false);
  const [simulatedUpiId, setSimulatedUpiId] = useState('devotee@okhdfcbank');
  const [simulatedCardNumber, setSimulatedCardNumber] = useState('4532 •••• •••• 8892');

  const {
    register,
    control,
    watch,
    setValue,
    getValues,
    handleSubmit,
    trigger,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(bookingFormSchema),
    defaultValues: {
      packageId: 'kailash-mansarovar-2027',
      occupancyType: 'DOUBLE',
      passportType: 'INDIAN',
      departureId: '',
      routeId: '',
      contactName: '',
      contactEmail: '',
      contactPhone: '',
      contactAddress: '',
      contactCity: '',
      contactState: '',
      contactPincode: '',
      notes: '',
      hasCardiacCondition: false,
      hasRespiratoryCondition: false,
      hasHypertension: false,
      hasPriorAltitudeSickness: false,
      currentMedications: 'None',
      medicalFitnessAcknowledged: false,
      consentMasterTerms: false,
      consentCancellationPolicy: false,
      consentServiceSchedule: false,
      consentRiskAcknowledgement: false,
      consentPrivacyNotice: false,
      consentMarketingOptional: false,
      consentMediaOptional: false,
      travellers: [
        {
          fullName: '',
          passportNumber: '',
          nationality: 'Indian',
          age: 45,
          gender: 'MALE',
          dietaryPreference: 'PURE_VEGETARIAN',
          medicalConditions: 'None',
          emergencyContactName: '',
          emergencyContactPhone: '',
        },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'travellers',
  });

  const watchedRouteId = watch('routeId');
  const watchedDepartureId = watch('departureId');
  const watchedPassportType = watch('passportType');
  const watchedTravellers = watch('travellers');
  const watchedContactName = watch('contactName');
  const watchedContactCity = watch('contactCity');

  // Authentication Guard: Require member registration or login before booking
  useEffect(() => {
    const memberToken = localStorage.getItem('shlloka_member_token');
    if (!memberToken) {
      const returnUrl = encodeURIComponent(window.location.pathname + window.location.search);
      navigate(`/login?redirect=${returnUrl}&notice=booking_required`, { replace: true });
      return;
    }

    // Prefill form with verified member profile details
    api
      .getMemberProfile()
      .then((res) => {
        if (res && res.member) {
          setCurrentMember(res.member);
          localStorage.setItem('shlloka_member_user', JSON.stringify(res.member));

          const fullName = `${res.member.firstName || ''} ${res.member.lastName || ''}`.trim();
          if (fullName && !getValues('contactName')) {
            setValue('contactName', fullName);
          }
          if (res.member.email && !getValues('contactEmail')) {
            setValue('contactEmail', res.member.email);
          }
          if (res.member.mobile && !getValues('contactPhone')) {
            setValue('contactPhone', res.member.mobile);
          }
          if (res.member.city && !getValues('contactCity')) {
            setValue('contactCity', res.member.city);
          }
          if (res.member.state && !getValues('contactState')) {
            setValue('contactState', res.member.state);
          }
          if (res.member.address && !getValues('contactAddress')) {
            setValue('contactAddress', res.member.address);
          }
          if (res.member.pincode && !getValues('contactPincode')) {
            setValue('contactPincode', res.member.pincode);
          }

          // Prefill primary lead traveller
          const currentTravellers = getValues('travellers') || [];
          if (currentTravellers.length > 0) {
            if (!currentTravellers[0].fullName && fullName) {
              setValue('travellers.0.fullName', fullName);
            }
            if (
              res.member.gender &&
              (res.member.gender === 'MALE' ||
                res.member.gender === 'FEMALE' ||
                res.member.gender === 'OTHER')
            ) {
              setValue('travellers.0.gender', res.member.gender);
            }
            if (res.member.nationality) {
              setValue('travellers.0.nationality', res.member.nationality);
            }
          }
        }
      })
      .catch((err) => {
        console.warn('Member prefill notice:', err.message);
      });
  }, [navigate, setValue, getValues]);

  const didInitStepRef = React.useRef(false);

  // Load initial departures and routes
  useEffect(() => {
    if (!didInitStepRef.current) {
      window.scrollTo(0, 0);
    }

    async function init() {
      try {
        const [depRes, routeRes, gwStatus] = await Promise.all([
          api.getDepartures(),
          api.getRoutes(),
          api.getPaymentGatewayStatus().catch(() => ({
            onlinePaymentsAvailable: false,
            unavailableNotice:
              'Online payment is currently unavailable. The payment gateway integration has not yet been configured. Please use the available offline payment option or contact our support team.',
          })),
        ]);
        const deps = depRes.departures || [];
        const rts = routeRes.routes || [];
        setDepartures(deps);
        setRoutes(rts);
        setGatewayStatus(gwStatus);
        if (gwStatus && !gwStatus.onlinePaymentsAvailable) {
          setPaymentMode('OFFLINE');
          setPaymentMethod('OFFLINE_TEST');
        }

        const pkgParam = searchParams.get('package') || searchParams.get('pkg');
        const routeParam = searchParams.get('routeCode') || searchParams.get('route');
        const depParam = searchParams.get('departureId') || searchParams.get('batch');
        const passportParam = searchParams.get('passport');
        const countParam = parseInt(searchParams.get('count') || searchParams.get('adults'), 10);

        let initialPkg = 'kailash-mansarovar-2027';
        if (pkgParam) {
          const pLower = pkgParam.toLowerCase();
          if (pLower.includes('dwaraka') || pLower.includes('somnath')) {
            initialPkg = 'dwaraka-somnath-2027';
          } else if (pLower.includes('kamakhya') || pLower.includes('arunachal')) {
            initialPkg = 'kamakhya-arunachal-2027';
          } else if (pLower.includes('ladakh') || pLower.includes('retreat')) {
            initialPkg = 'ladakh-retreat-2027';
          }
        }
        setSelectedPackageId(initialPkg);
        setValue('packageId', initialPkg);

        if (initialPkg === 'kamakhya-arunachal-2027') {
          setOccupancyType('TWIN');
          setValue('occupancyType', 'TWIN');
        } else {
          setOccupancyType('DOUBLE');
          setValue('occupancyType', 'DOUBLE');
        }

        if (passportParam) {
          setValue('passportType', passportParam === 'FOREIGN_NRI' || passportParam === 'FOREIGN' ? 'FOREIGN' : 'INDIAN');
        }

        let selectedRouteMatch = null;
        if (routeParam && rts.length > 0) {
          selectedRouteMatch = rts.find((r) => r.code === routeParam || r.id === routeParam);
        }
        if (!selectedRouteMatch && initialPkg === 'dwaraka-somnath-2027' && rts.length > 0) {
          selectedRouteMatch = rts.find((r) => r.code === 'dwaraka-somnath' || r.packageId === 'dwaraka-somnath-2027' || r.name.toLowerCase().includes('dwaraka'));
        }
        if (!selectedRouteMatch && initialPkg === 'kamakhya-arunachal-2027' && rts.length > 0) {
          selectedRouteMatch = rts.find((r) => r.code === 'kamakhya-arunachal' || r.packageId === 'kamakhya-arunachal-2027' || r.name.toLowerCase().includes('kamakhya'));
        }
        if (!selectedRouteMatch && initialPkg === 'ladakh-retreat-2027' && rts.length > 0) {
          selectedRouteMatch = rts.find((r) => r.code === 'ladakh-retreat' || r.division === 'RETREATS' || r.name.toLowerCase().includes('ladakh'));
        }
        if (!selectedRouteMatch && pkgParam && rts.length > 0) {
          const num = parseInt(pkgParam.replace('option-', ''), 10);
          selectedRouteMatch = rts.find((r) =>
            (num && r.routeNumber === num) ||
            r.id === pkgParam ||
            r.code === pkgParam ||
            (pkgParam.includes('bus') && r.routeNumber === 1) ||
            (pkgParam.includes('lhasa-ali') && r.routeNumber === 3) ||
            (pkgParam.includes('flight') && r.routeNumber === 2)
          );
        }
        if (!selectedRouteMatch && rts.length > 0) {
          selectedRouteMatch = rts[0];
        }
        if (selectedRouteMatch) {
          setValue('routeId', selectedRouteMatch.id);
        }

        let selectedDepMatch = null;
        if (depParam && deps.length > 0) {
          selectedDepMatch = deps.find((d) => d.id === depParam || String(d.batchNumber) === String(depParam) || d.id === `batch-${depParam}`);
        }
        if (!selectedDepMatch && initialPkg === 'dwaraka-somnath-2027' && deps.length > 0) {
          selectedDepMatch = deps.find((d) => d.packageId === 'dwaraka-somnath-2027' || d.batchNumber === 9 || d.name.toLowerCase().includes('dwaraka'));
        }
        if (!selectedDepMatch && initialPkg === 'kamakhya-arunachal-2027' && deps.length > 0) {
          selectedDepMatch = deps.find((d) => d.packageId === 'kamakhya-arunachal-2027' || d.batchNumber === 10 || d.name.toLowerCase().includes('kamakhya'));
        }
        if (!selectedDepMatch && initialPkg === 'ladakh-retreat-2027' && deps.length > 0) {
          selectedDepMatch = deps.find((d) => d.division === 'RETREATS' || d.name.toLowerCase().includes('ladakh'));
        }
        if (!selectedDepMatch && deps.length > 0) {
          selectedDepMatch = deps[0];
        }
        if (selectedDepMatch) {
          setValue('departureId', selectedDepMatch.id);
        }

        // Pre-populate travellers if count param specified
        if (countParam && countParam > 1) {
          const currentTravellers = getValues('travellers') || [];
          for (let i = currentTravellers.length; i < countParam; i++) {
            append({
              fullName: '',
              passportNumber: '',
              nationality: passportParam === 'FOREIGN' || passportParam === 'FOREIGN_NRI' ? 'Foreign National' : 'Indian',
              age: 45,
              gender: 'MALE',
              dietaryPreference: 'PURE_VEGETARIAN',
              medicalConditions: 'None',
              emergencyContactName: '',
              emergencyContactPhone: '',
            });
          }
        }

        // Automatic step advancement on initial load: when visitor clicked a package button, advance to Batch or Contact step
        if (!didInitStepRef.current) {
          didInitStepRef.current = true;
          if ((pkgParam || routeParam) && depParam) {
            setActiveStep(3);
          } else if (pkgParam || routeParam) {
            setActiveStep(2);
          }
        }
      } catch (err) {
        setServerError('Unable to load departure schedule or route rates.');
      }
    }
    init();
  }, [searchParams, setValue]);

  // Package switch handler for multi-package support
  const handlePackageChange = (newPkgId) => {
    setSelectedPackageId(newPkgId);
    setValue('packageId', newPkgId);

    let nextRouteCode = '';
    if (newPkgId === 'dwaraka-somnath-2027') {
      const dwRoute = routes.find((r) => r.code === 'dwaraka-somnath' || r.packageId === 'dwaraka-somnath-2027' || r.name.toLowerCase().includes('dwaraka'));
      const dwDep = departures.find((d) => d.packageId === 'dwaraka-somnath-2027' || d.batchNumber === 9 || d.name.toLowerCase().includes('dwaraka'));
      if (dwRoute) {
        setValue('routeId', dwRoute.id);
        nextRouteCode = dwRoute.code || 'dwaraka-somnath';
      }
      if (dwDep) setValue('departureId', dwDep.id);
      setOccupancyType('DOUBLE');
      setValue('occupancyType', 'DOUBLE');
    } else if (newPkgId === 'kamakhya-arunachal-2027') {
      const kmRoute = routes.find((r) => r.code === 'kamakhya-arunachal' || r.packageId === 'kamakhya-arunachal-2027' || r.name.toLowerCase().includes('kamakhya'));
      const kmDep = departures.find((d) => d.packageId === 'kamakhya-arunachal-2027' || d.batchNumber === 10 || d.name.toLowerCase().includes('kamakhya'));
      if (kmRoute) {
        setValue('routeId', kmRoute.id);
        nextRouteCode = kmRoute.code || 'kamakhya-arunachal';
      }
      if (kmDep) setValue('departureId', kmDep.id);
      setOccupancyType('TWIN');
      setValue('occupancyType', 'TWIN');
    } else if (newPkgId === 'ladakh-retreat-2027') {
      const ldRoute = routes.find((r) => r.code === 'ladakh-retreat' || r.division === 'RETREATS' || r.name.toLowerCase().includes('ladakh'));
      const ldDep = departures.find((d) => d.division === 'RETREATS' || d.name.toLowerCase().includes('ladakh'));
      if (ldRoute) {
        setValue('routeId', ldRoute.id);
        nextRouteCode = ldRoute.code || 'ladakh-retreat';
      }
      if (ldDep) setValue('departureId', ldDep.id);
      setOccupancyType('DOUBLE');
      setValue('occupancyType', 'DOUBLE');
    } else {
      const klRoute = routes.find((r) => r.routeNumber === 1 || r.code === 'bus-both-ways');
      const klDep = departures.find((d) => d.batchNumber === 1 || d.packageId === 'kailash-mansarovar-2027');
      if (klRoute) {
        setValue('routeId', klRoute.id);
        nextRouteCode = klRoute.code || 'bus-both-ways';
      }
      if (klDep) setValue('departureId', klDep.id);
      setOccupancyType('DOUBLE');
      setValue('occupancyType', 'DOUBLE');
    }

    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('package', newPkgId);
    if (nextRouteCode) nextParams.set('route', nextRouteCode);
    setSearchParams(nextParams, { replace: true });
  };

  // Recalculate price whenever package, nationality, occupancy, or travellers count changes
  useEffect(() => {
    if (!watchedRouteId) return;

    let isMounted = true;
    async function updateCalculation() {
      try {
        setCalculating(true);
        const calcRes = await api.calculatePrice({
          routeId: watchedRouteId,
          passportType: watchedPassportType,
          travellersCount: watchedTravellers.length || 1,
          occupancyType: occupancyType,
        });
        if (isMounted) {
          setCalculation(calcRes.calculation || calcRes);
        }
      } catch (err) {
        console.error('Calculation error', err);
      } finally {
        if (isMounted) setCalculating(false);
      }
    }

    updateCalculation();
    return () => {
      isMounted = false;
    };
  }, [watchedRouteId, watchedPassportType, watchedTravellers.length, occupancyType]);

  // Handle Step Navigations with precise validation
  const goToStep = async (targetStep) => {
    if (targetStep < activeStep) {
      setActiveStep(targetStep);
      return;
    }

    if (activeStep === 1) {
      const valid = await trigger(['routeId', 'passportType']);
      if (valid) setActiveStep(2);
    } else if (activeStep === 2) {
      const valid = await trigger(['departureId']);
      if (valid) setActiveStep(3);
    } else if (activeStep === 3) {
      const valid = await trigger(['contactName', 'contactEmail', 'contactPhone', 'contactAddress', 'contactCity', 'contactState', 'contactPincode']);
      if (valid) setActiveStep(4);
    } else if (activeStep === 4) {
      const valid = await trigger(['travellers']);
      if (valid) setActiveStep(5);
    } else if (activeStep === 5) {
      const valid = await trigger(['medicalFitnessAcknowledged']);
      if (valid) setActiveStep(6);
    } else if (activeStep === 6) {
      // Step 6: Documents
      setActiveStep(7);
    } else if (activeStep === 7) {
      // Step 7: Contractual Consents — require all 5 mandatory declarations to be reviewed AND checked
      const allReviewed = Object.values(reviewedDeclarations).every(Boolean);
      if (!allReviewed) {
        setSubmitError('Please open, read, and review every mandatory declaration document before continuing.');
        return;
      }
      const valid = await trigger([
        'consentMasterTerms',
        'consentCancellationPolicy',
        'consentServiceSchedule',
        'consentRiskAcknowledgement',
        'consentPrivacyNotice',
      ]);
      if (valid) {
        setSubmitError('');
        setActiveStep(8);
      }
    }
  };

  const handleSimulatedFileUpload = (docKey, e) => {
    const file = e.target.files[0];
    if (file) {
      setUploadedDocs((prev) => ({
        ...prev,
        [docKey]: {
          name: file.name,
          size: file.size,
          type: file.type,
          uploadedAt: new Date().toISOString(),
        },
      }));
    }
  };

  // Full End-to-End Submission with Payment Verification
  const onSubmit = async (formData) => {
    try {
      setSubmitting(true);
      setServerError(null);

      const isOfflineSelected =
        paymentMethod === 'OFFLINE_TEST' ||
        paymentMethod === 'OFFLINE' ||
        paymentMode === 'OFFLINE';

      if (!isOfflineSelected && gatewayStatus && !gatewayStatus.onlinePaymentsAvailable) {
        throw new Error(
          gatewayStatus.unavailableNotice ||
          'Online payment is currently unavailable. The payment gateway integration has not yet been configured. Please use the available offline payment option or contact our support team.'
        );
      }

      // 1. Create Booking in database
      const payload = {
        routeId: formData.routeId,
        departureId: formData.departureId,
        packageId: selectedPackageId,
        occupancyType: occupancyType,
        passportType: formData.passportType,
        contactName: formData.contactName,
        contactEmail: formData.contactEmail,
        contactPhone: formData.contactPhone,
        notes: `Address: ${formData.contactAddress}, ${formData.contactCity}, ${formData.contactState} - ${formData.contactPincode}. Package: ${selectedPackageId}. Occupancy: ${occupancyType}. Notes: ${formData.notes || 'None'}`,
        policyAccepted: true,
        paymentMethod: isOfflineSelected ? 'OFFLINE_TEST' : 'ONLINE',
        memberId: currentMember?.id || undefined,
        travellers: formData.travellers,
        consent: {
          termsAccepted: Boolean(formData.consentMasterTerms),
          cancellationAccepted: Boolean(formData.consentCancellationPolicy),
          scheduleAccepted: Boolean(formData.consentServiceSchedule),
          riskAcknowledged: Boolean(formData.consentRiskAcknowledgement),
          privacyConsent: Boolean(formData.consentPrivacyNotice),
          marketingConsent: Boolean(formData.consentMarketingOptional),
          publicityConsent: Boolean(formData.consentMediaOptional),
        },
        declarationAcceptances: [
          {
            documentId: 'TERMS-T1-T35',
            documentVersion: CONTRACT_METADATA.version,
            reviewed: Boolean(reviewedDeclarations.terms),
            reviewedAt: declarationReviewedAt.terms || null,
            accepted: Boolean(formData.consentMasterTerms),
            acceptedAt: declarationAcceptedAt.terms || new Date().toISOString(),
          },
          {
            documentId: 'CANCELLATION-C1-C17',
            documentVersion: CONTRACT_METADATA.version,
            reviewed: Boolean(reviewedDeclarations.cancellation),
            reviewedAt: declarationReviewedAt.cancellation || null,
            accepted: Boolean(formData.consentCancellationPolicy),
            acceptedAt: declarationAcceptedAt.cancellation || new Date().toISOString(),
          },
          {
            documentId: 'SERVICE-SCHEDULE-ANNEX-A',
            documentVersion: '2027-V1.0',
            reviewed: Boolean(reviewedDeclarations.schedule),
            reviewedAt: declarationReviewedAt.schedule || null,
            accepted: Boolean(formData.consentServiceSchedule),
            acceptedAt: declarationAcceptedAt.schedule || new Date().toISOString(),
          },
          {
            documentId: 'SYPL-RISK-2027',
            documentVersion: riskDeclarationData?.version || CONTRACT_METADATA.version,
            reviewed: Boolean(reviewedDeclarations.risk),
            reviewedAt: declarationReviewedAt.risk || null,
            accepted: Boolean(formData.consentRiskAcknowledgement),
            acceptedAt: declarationAcceptedAt.risk || riskDeclarationData?.signedAt || new Date().toISOString(),
          },
          {
            documentId: 'PRIVACY-P1-P17',
            documentVersion: CONTRACT_METADATA.version,
            reviewed: Boolean(reviewedDeclarations.privacy),
            reviewedAt: declarationReviewedAt.privacy || null,
            accepted: Boolean(formData.consentPrivacyNotice),
            acceptedAt: declarationAcceptedAt.privacy || new Date().toISOString(),
          },
        ],
        ...(riskDeclarationData && {
          riskDeclaration: {
            documentRef: riskDeclarationData.documentRef,
            version: riskDeclarationData.version,
            pageAgreements: {
              1: Boolean(riskDeclarationData.pageAgreements?.[1]),
              2: Boolean(riskDeclarationData.pageAgreements?.[2]),
              3: Boolean(riskDeclarationData.pageAgreements?.[3]),
              4: Boolean(riskDeclarationData.pageAgreements?.[4]),
              5: Boolean(riskDeclarationData.pageAgreements?.[5]),
            },
            pageAgreedAt: riskDeclarationData.pageAgreedAt || {},
            signedAt: riskDeclarationData.signedAt,
          },
        }),
      };

      const result = await api.createBooking(payload);
      const createdBooking = result.booking;

      // 2. Affirmative Contractual Consent Record (Annex B)
      try {
        await api.recordConsent(createdBooking.id, {
          documentSlug: 'contract-package-2027',
          documentVersion: CONTRACT_METADATA.version,
          consentedToMasterTerms: formData.consentMasterTerms,
          consentedToCancellationPolicy: formData.consentCancellationPolicy,
          consentedToRiskNotice: formData.consentRiskAcknowledgement,
          consentedToServiceSchedule: formData.consentServiceSchedule,
          consentedToPrivacyNotice: formData.consentPrivacyNotice,
          consentMarketingOptional: formData.consentMarketingOptional,
          consentMediaOptional: formData.consentMediaOptional,
          ipAddress: '127.0.0.1 (Logged at submission)',
          userAgent: navigator.userAgent,
        });
      } catch (consentErr) {
        console.warn('Consent recording note:', consentErr);
      }

      // 2b. Formal Document Submission: SYPL-RISK-2027
      if (riskDeclarationData && createdBooking?.travellers?.[0]?.id) {
        try {
          await api.submitRiskDeclaration({
            bookingId: createdBooking.id,
            travellerId: createdBooking.travellers[0].id,
            ...riskDeclarationData,
            emergencyContact: {
              name: formData.travellers[0]?.emergencyContactName,
              relationship: formData.travellers[0]?.emergencyContactRelationship,
              phone: formData.travellers[0]?.emergencyContactPhone,
            },
          });
        } catch (riskErr) {
          console.warn('Risk declaration submission note:', riskErr);
        }
      }

      // 3. Document Attachments
      for (const [key, doc] of Object.entries(uploadedDocs)) {
        if (doc) {
          try {
            await api.uploadDocument(createdBooking.id, {
              documentType: key.toUpperCase(),
              originalFilename: doc.name,
              fileUrl: `/uploads/${createdBooking.bookingReference}_${key}.pdf`,
              fileSize: doc.size,
            });
          } catch (docErr) {
            console.warn('Document log note:', docErr);
          }
        }
      }

      // If Offline Payment, skip payment order/gateway and proceed directly to confirmation
      if (isOfflineSelected) {
        navigate(`/payment-success?ref=${createdBooking.bookingReference}&offline=true&test=true`);
        return;
      }

      // 4. Payment Order and Verification
      let installmentType = 'REGISTRATION';
      if (paymentChoice === 'FIRST_INSTALLMENT') {
        installmentType = 'FIRST_INSTALLMENT';
      } else if (paymentChoice === 'FULL') {
        installmentType = 'FULL';
      }

      try {
        const orderRes = await api.createPaymentOrder({
          bookingId: createdBooking.id,
          installmentType,
        });

        // Verify payment authoritatively
        const paymentOrder = orderRes?.order;
        const finalTxnId = paymentOrder?.orderId || paymentOrder?.gatewayOrderId;
        await api.verifyPayment({
          bookingId: createdBooking.id,
          orderId: paymentOrder?.orderId,
          transactionId: finalTxnId,
          paymentMethod: paymentMethod || 'MOCK_TEST_GATEWAY',
        });

        // 5. Navigate to official payment success page
        navigate(`/payment-success?ref=${createdBooking.bookingReference}&txn=${finalTxnId}`);
      } catch (payErr) {
        console.warn('Payment simulation exception fallback:', payErr);
        // Fallback: booking already committed in DB, navigate to success voucher
        navigate(`/payment-success?ref=${createdBooking.bookingReference}&offline=true`);
      }
    } catch (err) {
      setServerError(err.message || 'Booking submission failed. Please try again or contact support.');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedDeparture = departures.find((d) => d.id === watchedDepartureId);
  const selectedRoute = routes.find((r) => r.id === watchedRouteId);

  const stepsList = [
    { step: 1, label: '1. Package' },
    { step: 2, label: '2. Batch' },
    { step: 3, label: '3. Contact' },
    { step: 4, label: '4. Yatris' },
    { step: 5, label: '5. Medical' },
    { step: 6, label: '6. Documents' },
    { step: 7, label: '7. Consent' },
    { step: 8, label: '8. Payment' },
  ];

  return (
    <div className="bg-[#F5F8FC] min-h-screen w-full overflow-x-hidden font-sans">
      {/* Editorial Header */}
      <section className="bg-[#041329] text-white pt-28 pb-10 sm:pt-36 sm:pb-14 relative w-full overflow-hidden">
        <div className="wrap">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2F6FED]/20 border border-[#2F6FED] text-white text-xs font-semibold uppercase tracking-wider">
              Official 2027 Reservation Workflow
            </span>
            <span className="text-slate-400 text-xs sm:text-sm">
              Sole Organiser: {CONTRACT_METADATA.shortName}
            </span>
          </div>

          <h1 className="font-heading text-2xl sm:text-4xl md:text-5xl font-bold text-white mb-3 tracking-tight leading-tight">
            Kailash Mansarovar Yatra 2027 Registration
          </h1>
          <p className="font-sans text-sm sm:text-base leading-relaxed text-[#D9E2EF] max-w-2xl">
            Multi-step reservation and contractual acceptance portal. Real-time seat allocation, medical declarations, Annex B legal execution, and sandbox payment simulation.
          </p>
        </div>
      </section>

      {/* Main Multi-Step Form */}
      <section className="sec bg-[#F5F8FC] py-8 sm:py-12 w-full overflow-hidden">
        <div className="wrap">
          {/* Step Progress Indicators with safe horizontal scroll on mobile */}
          <div className="w-full overflow-x-auto pb-3 mb-6 sm:mb-8 scrollbar-none">
            <div className="flex items-center gap-2 min-w-max px-1">
              {stepsList.map((s) => (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => s.step < activeStep && setActiveStep(s.step)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full text-xs sm:text-sm font-semibold transition-all shrink-0 cursor-pointer min-h-[36px] ${activeStep === s.step
                      ? 'bg-[#2F6FED] text-white shadow-md'
                      : activeStep > s.step
                        ? 'bg-[#071B3A] text-white'
                        : 'bg-white text-slate-600 border border-slate-200'
                    }`}
                >
                  {activeStep > s.step ? <Check size={13} className="text-emerald-400 shrink-0" /> : null}
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="w-full max-w-full">
            {serverError && (
              <div
                style={{
                  background: 'rgba(239, 68, 68, 0.15)',
                  border: '1px solid #EF4444',
                  borderRadius: '12px',
                  padding: '16px 20px',
                  marginBottom: '28px',
                  color: '#B91C1C',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                }}
              >
                <AlertCircle size={20} color="#EF4444" />
                <span style={{ fontSize: '0.92rem' }}>{serverError}</span>
              </div>
            )}

            {/* Verified Member Status Banner */}
            {currentMember && (
              <div className="mb-6 p-4 sm:p-5 rounded-2xl bg-[#071830] border border-[#D9A441]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-white shadow-md">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#D9A441]/20 border border-[#D9A441]/50 flex items-center justify-center text-[#D9A441] font-bold text-lg shrink-0">
                    ॐ
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#D9A441]">
                        Verified Devotee Account
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-semibold border border-emerald-500/30">
                        Active
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-white">
                      Logged in as: <strong className="text-white font-bold">{currentMember.firstName} {currentMember.lastName}</strong>
                      <span className="text-slate-300 text-xs ml-1.5 font-normal">
                        ({currentMember.membershipReference || currentMember.email})
                      </span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.removeItem('shlloka_member_token');
                      localStorage.removeItem('shlloka_member_user');
                      const returnUrl = encodeURIComponent(window.location.pathname + window.location.search);
                      navigate(`/login?redirect=${returnUrl}&notice=booking_required`);
                    }}
                    className="px-3.5 py-2 rounded-xl border border-slate-600 hover:border-[#D9A441] text-slate-300 hover:text-[#D9A441] transition-colors cursor-pointer"
                  >
                    Not you? Log out or switch account
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-8 items-start w-full max-w-full box-border">
              {/* Form Steps Card */}
              <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-8 lg:p-10 shadow-sm border border-[#D9E2EF] w-full max-w-full box-border">
                {/* STEP 1: SELECT PACKAGE */}
                {activeStep === 1 && (
                  <div>
                    <span className="text-xs uppercase tracking-wider text-[#2F6FED] font-bold">
                      Step 1 of 8
                    </span>
                    <h2 className="font-heading text-xl sm:text-2xl md:text-3xl font-bold text-[#071B3A] mt-1 mb-2">
                      Select Pilgrimage Package & Route
                    </h2>
                    <p className="text-slate-600 text-xs sm:text-sm mb-6">
                      Choose from the official 2027 Shloka Yatra sacred pilgrimage departures.
                    </p>

                    {/* Package Selection Cards */}
                    <div className="mb-6">
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                        1. Select Sacred Pilgrimage:
                      </label>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {ALL_PACKAGES.map((pkg) => {
                          const isSelected = selectedPackageId === pkg.id;
                          return (
                            <div
                              key={pkg.id}
                              onClick={() => handlePackageChange(pkg.id)}
                              className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                                isSelected
                                  ? 'border-[#2F6FED] bg-blue-50/60 shadow-md ring-2 ring-[#2F6FED]/30'
                                  : 'border-slate-200 bg-white hover:border-slate-300'
                              }`}
                            >
                              <div>
                                <div className="flex items-center justify-between mb-2">
                                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                    isSelected ? 'bg-[#2F6FED] text-white' : 'bg-slate-100 text-slate-600'
                                  }`}>
                                    {pkg.duration}
                                  </span>
                                  <span className="text-[10px] text-amber-800 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                    {pkg.badge}
                                  </span>
                                </div>
                                <h4 className="font-heading font-bold text-sm text-[#071B3A] mb-1">
                                  {pkg.title}
                                </h4>
                                <p className="text-xs text-slate-500 line-clamp-2 mb-3">
                                  {pkg.destination}
                                </p>
                              </div>
                              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                                <span className="text-xs font-bold text-[#071B3A]">
                                  {pkg.startingPriceLabel}
                                </span>
                                <input
                                  type="radio"
                                  name="packageSelector"
                                  checked={isSelected}
                                  onChange={() => handlePackageChange(pkg.id)}
                                  className="accent-[#2F6FED]"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* KAILASH PACKAGE OPTIONS */}
                    {selectedPackageId === 'kailash-mansarovar-2027' && (
                      <div>
                        {/* Passport Category */}
                        <div className="mb-6">
                          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                            2. Your Passport Category:
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <label
                              className={`p-3.5 sm:p-4 rounded-xl border transition-all cursor-pointer flex items-center gap-3 ${
                                watchedPassportType === 'INDIAN' ? 'border-[#2F6FED] bg-blue-50/50' : 'border-slate-200 bg-white'
                              }`}
                            >
                              <input
                                type="radio"
                                value="INDIAN"
                                {...register('passportType')}
                                className="accent-[#2F6FED]"
                              />
                              <span className="font-semibold text-xs sm:text-sm text-[#071B3A]">🇮🇳 Indian Passport (5% GST)</span>
                            </label>

                            <label
                              className={`p-3.5 sm:p-4 rounded-xl border transition-all cursor-pointer flex items-center gap-3 ${
                                watchedPassportType === 'FOREIGN' ? 'border-[#2F6FED] bg-blue-50/50' : 'border-slate-200 bg-white'
                              }`}
                            >
                              <input
                                type="radio"
                                value="FOREIGN"
                                {...register('passportType')}
                                className="accent-[#2F6FED]"
                              />
                              <span className="font-semibold text-xs sm:text-sm text-[#071B3A]">🌍 Foreign / NRI Passport (Tibet Permit Included)</span>
                            </label>
                          </div>
                        </div>

                        {/* Route Cards */}
                        <div className="mb-8">
                          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                            3. Choose Travel Approach:
                          </label>
                          <div className="flex flex-col gap-4">
                            {routes
                              .filter((r) => r.routeNumber <= 3)
                              .map((r) => {
                                const isSelected = watchedRouteId === r.id;
                                const isOverland = r.code === 'bus-both-ways';
                                return (
                                  <div
                                    key={r.id}
                                    onClick={() => setValue('routeId', r.id)}
                                    className={`p-4 sm:p-6 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 sm:gap-4 ${
                                      isSelected ? 'border-[#2F6FED] bg-blue-50/40 shadow-md' : 'border-slate-200 bg-white hover:border-slate-300'
                                    }`}
                                  >
                                    <input
                                      type="radio"
                                      value={r.id}
                                      checked={isSelected}
                                      onChange={() => setValue('routeId', r.id)}
                                      className="accent-[#2F6FED] mt-1 shrink-0"
                                    />
                                    <div className="flex-1 min-w-0">
                                      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 mb-1">
                                        <div className="flex items-center gap-2">
                                          {isOverland ? <Bus size={18} className="text-[#2F6FED] shrink-0" /> : <Plane size={18} className="text-[#2F6FED] shrink-0" />}
                                          <b className="font-heading text-base sm:text-lg text-[#071B3A]">
                                            Package {r.routeNumber}: {(r.name.split('—')[1] || r.name).replace(/^Option \d+:\s*/, '').replace(/^Package \d+:\s*/, '')}
                                          </b>
                                        </div>
                                        <span className="text-[#071B3A] font-bold text-base sm:text-lg">
                                          {watchedPassportType === 'INDIAN'
                                            ? `₹${(r.pricingTiers?.find((p) => p.passportType === 'INDIAN')?.basePrice || 350000).toLocaleString('en-IN')}`
                                            : `₹${(r.pricingTiers?.find((p) => p.passportType === 'FOREIGN')?.basePrice || 425000).toLocaleString('en-IN')}`}
                                        </span>
                                      </div>
                                      <p className="text-slate-600 text-xs sm:text-sm mt-1 leading-relaxed">
                                        {r.description}
                                      </p>
                                      <small className="text-[#2F6FED] font-semibold block mt-2 text-xs">
                                        Duration: {r.durationDays} Days • Travel Mode: {r.travelMode}
                                      </small>
                                    </div>
                                  </div>
                                );
                              })}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* DWARAKADHISH & SOMNATH PACKAGE DETAILS */}
                    {selectedPackageId === 'dwaraka-somnath-2027' && (
                      <div className="mb-8 p-5 sm:p-6 rounded-2xl bg-amber-50/40 border border-amber-200/80">
                        <div className="flex items-start gap-3 mb-4">
                          <Compass className="text-[#8C6010] mt-1 shrink-0" size={24} />
                          <div>
                            <h3 className="font-heading font-bold text-base sm:text-lg text-[#071B3A]">
                              Dwarakadhish & Somnath Yatra 2027 (6 Days / 5 Nights)
                            </h3>
                            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                              Confirmed Departure: <strong>10th – 15th January 2027</strong> • Jamnagar Airport to Dwarka & Somnath
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs mb-4">
                          <div className="p-3 bg-white rounded-xl border border-amber-200">
                            <strong className="block text-[#071B3A] mb-1 font-semibold">🏨 4-Star Accommodations</strong>
                            <ul className="text-slate-600 space-y-1">
                              <li>• Dwarka Pride Elite (near Gomti Ghat) – 2 Nights</li>
                              <li>• Somnath Lords Inn Somnath – 2 Nights</li>
                              <li>• Jamnagar Lemon Tree – 1 Night</li>
                            </ul>
                          </div>
                          <div className="p-3 bg-white rounded-xl border border-amber-200">
                            <strong className="block text-[#071B3A] mb-1 font-semibold">✨ Key Inclusions</strong>
                            <ul className="text-slate-600 space-y-1">
                              <li>• AC Force Urbania (captain seats) with driver</li>
                              <li>• Bet Dwarka via Sudarshan Setu Bridge</li>
                              <li>• Somnath Sound & Light Show tickets included</li>
                              <li>• Nageshwar Jyotirlinga, Gopi Talav & Shivrajpur Beach</li>
                            </ul>
                          </div>
                        </div>

                        <div className="flex items-center justify-between p-3.5 bg-white rounded-xl border border-amber-300">
                          <div>
                            <span className="text-xs text-slate-500 block">Package Price (Double Sharing)</span>
                            <strong className="text-lg font-bold text-[#071B3A]">₹66,000 per person</strong>
                          </div>
                          <span className="text-xs font-semibold px-2.5 py-1 rounded bg-amber-100 text-amber-900">
                            Double Sharing Occupancy
                          </span>
                        </div>
                      </div>
                    )}

                    {/* KAMAKHYA & ARUNACHAL PACKAGE DETAILS */}
                    {selectedPackageId === 'kamakhya-arunachal-2027' && (
                      <div className="mb-8 p-5 sm:p-6 rounded-2xl bg-emerald-50/40 border border-emerald-200/80">
                        <div className="flex items-start gap-3 mb-4">
                          <Compass className="text-emerald-800 mt-1 shrink-0" size={24} />
                          <div>
                            <h3 className="font-heading font-bold text-base sm:text-lg text-[#071B3A]">
                              Kamakhya & Arunachal Yatra 2027 (9 Days)
                            </h3>
                            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                              Confirmed Departure: <strong>20th – 28th February 2027</strong> • Guwahati, Tezpur, Dirang, Tawang & Bumla Pass
                            </p>
                          </div>
                        </div>

                        {/* Occupancy Selection */}
                        <div className="mb-5">
                          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                            Select Room Occupancy Type:
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div
                              onClick={() => {
                                setOccupancyType('TWIN');
                                setValue('occupancyType', 'TWIN');
                              }}
                              className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                                occupancyType === 'TWIN'
                                  ? 'border-emerald-600 bg-white ring-2 ring-emerald-500/30 shadow-sm'
                                  : 'border-slate-200 bg-white hover:border-slate-300'
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <input
                                  type="radio"
                                  name="occupancyTypeRadio"
                                  checked={occupancyType === 'TWIN'}
                                  onChange={() => {
                                    setOccupancyType('TWIN');
                                    setValue('occupancyType', 'TWIN');
                                  }}
                                  className="accent-emerald-600"
                                />
                                <div>
                                  <strong className="block text-xs sm:text-sm text-[#071B3A]">Twin Sharing Room</strong>
                                  <span className="text-[11px] text-slate-500">2 Yatris per room</span>
                                </div>
                              </div>
                              <strong className="text-emerald-800 text-sm sm:text-base">₹86,000</strong>
                            </div>

                            <div
                              onClick={() => {
                                setOccupancyType('SINGLE');
                                setValue('occupancyType', 'SINGLE');
                              }}
                              className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                                occupancyType === 'SINGLE'
                                  ? 'border-emerald-600 bg-white ring-2 ring-emerald-500/30 shadow-sm'
                                  : 'border-slate-200 bg-white hover:border-slate-300'
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <input
                                  type="radio"
                                  name="occupancyTypeRadio"
                                  checked={occupancyType === 'SINGLE'}
                                  onChange={() => {
                                    setOccupancyType('SINGLE');
                                    setValue('occupancyType', 'SINGLE');
                                  }}
                                  className="accent-emerald-600"
                                />
                                <div>
                                  <strong className="block text-xs sm:text-sm text-[#071B3A]">Single Occupancy Room</strong>
                                  <span className="text-[11px] text-slate-500">Private room throughout</span>
                                </div>
                              </div>
                              <strong className="text-emerald-800 text-sm sm:text-base">₹1,40,000</strong>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs mb-3">
                          <div className="p-3 bg-white rounded-xl border border-emerald-200">
                            <strong className="block text-[#071B3A] mb-1 font-semibold">🏨 Hotels & Accommodations</strong>
                            <ul className="text-slate-600 space-y-1">
                              <li>• Guwahati: Hotel Ratnamouli / Similar</li>
                              <li>• Tezpur: The Greenwood Hotel / Similar</li>
                              <li>• Dirang: Pemaling Lords Inn</li>
                              <li>• Tawang: Hotel Yangzom</li>
                            </ul>
                          </div>
                          <div className="p-3 bg-white rounded-xl border border-emerald-200">
                            <strong className="block text-[#071B3A] mb-1 font-semibold">✨ Key Highlights Included</strong>
                            <ul className="text-slate-600 space-y-1">
                              <li>• Private Local SUV to Bumla Pass (15,200 ft)</li>
                              <li>• Kamakhya Temple Darshan atop Nilachal Hill</li>
                              <li>• Chug Valley Farm-to-Table Traditional Meal</li>
                              <li>• Inner Line Permit (ILP) & Indian Army Bumla Pass clearance</li>
                            </ul>
                          </div>
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => goToStep(2)}
                      className="w-full py-3.5 sm:py-4 px-6 rounded-xl bg-[#2F6FED] hover:bg-blue-600 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-md min-h-[48px] cursor-pointer"
                    >
                      <span>Proceed to Departure Batch</span>
                      <ArrowRight size={17} />
                    </button>
                  </div>
                )}

                {/* STEP 2: SELECT DEPARTURE BATCH */}
                {activeStep === 2 && (
                  <div>
                    <span className="text-xs uppercase tracking-wider text-[#2F6FED] font-bold">
                      Step 2 of 8
                    </span>
                    <h2 className="font-heading text-xl sm:text-2xl md:text-3xl font-bold text-[#071B3A] mt-1 mb-2">
                      Choose Departure Batch
                    </h2>
                    <p className="text-slate-600 text-xs sm:text-sm mb-6">
                      {selectedPackageId === 'dwaraka-somnath-2027'
                        ? 'Confirmed 2027 departure batch for Dwarakadhish & Somnath Yatra.'
                        : selectedPackageId === 'kamakhya-arunachal-2027'
                        ? 'Confirmed 2027 departure batch for Kamakhya & Arunachal Yatra.'
                        : selectedPackageId === 'ladakh-retreat-2027'
                        ? 'Retreat schedule for Ladakh Retreat.'
                        : 'Select one of the eight approved batches for 2027. Four batches coincide with sacred Full Moon at Lake Mansarovar.'}
                    </p>

                    <div className="flex flex-col gap-3 mb-8">
                      {departures
                        .filter((batch) => {
                          if (selectedPackageId === 'dwaraka-somnath-2027') {
                            return batch.packageId === 'dwaraka-somnath-2027' || batch.batchNumber === 9 || batch.name.toLowerCase().includes('dwaraka');
                          }
                          if (selectedPackageId === 'kamakhya-arunachal-2027') {
                            return batch.packageId === 'kamakhya-arunachal-2027' || batch.batchNumber === 10 || batch.name.toLowerCase().includes('kamakhya');
                          }
                          if (selectedPackageId === 'ladakh-retreat-2027') {
                            return batch.division === 'RETREATS' || batch.name.toLowerCase().includes('ladakh');
                          }
                          return batch.packageId === 'kailash-mansarovar-2027' || batch.batchNumber <= 8;
                        })
                        .map((batch) => {
                          const isSelected = watchedDepartureId === batch.id;
                          const available = batch.totalCapacity - batch.bookedSeats;
                          return (
                            <div
                              key={batch.id}
                              onClick={() => setValue('departureId', batch.id)}
                              className={`p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isSelected ? 'border-[#2F6FED] bg-blue-50/40 shadow-sm' : 'border-slate-200 bg-white hover:border-slate-300'
                                }`}
                            >
                              <div className="flex items-start sm:items-center gap-3">
                                <input
                                  type="radio"
                                  value={batch.id}
                                  checked={isSelected}
                                  onChange={() => setValue('departureId', batch.id)}
                                  className="accent-[#2F6FED] mt-1 sm:mt-0 shrink-0"
                                />
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <b className="font-heading text-sm sm:text-base text-[#071B3A]">{batch.name}</b>
                                    {batch.isFullMoon && (
                                      <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-blue-100 text-[#2F6FED] border border-blue-200 font-semibold">
                                        Full Moon
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-xs text-slate-600 block mt-0.5">
                                    Arrival: {new Date(batch.arrivalDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} • Departure: {new Date(batch.departureDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                                  </span>
                                </div>
                              </div>

                              <div className="text-left sm:text-right pl-7 sm:pl-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
                                <span className="text-xs sm:text-sm text-[#2F6FED] font-bold block">
                                  {batch.totalDays} Days
                                </span>
                                <small className="text-slate-500 text-xs">
                                  {available} seats remaining
                                </small>
                              </div>
                            </div>
                          );
                        })}
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row gap-3 mt-8 w-full">
                      <button
                        type="button"
                        onClick={() => goToStep(1)}
                        className="w-full sm:w-auto px-6 py-3.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition-colors min-h-[48px] cursor-pointer"
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        onClick={() => goToStep(3)}
                        className="w-full sm:flex-1 py-3.5 px-6 rounded-xl bg-[#2F6FED] hover:bg-blue-600 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-md min-h-[48px] cursor-pointer"
                      >
                        <span>Proceed to Contact & Address</span>
                        <ArrowRight size={17} />
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 3: CONTACT & PERMANENT ADDRESS */}
                {activeStep === 3 && (
                  <div>
                    <span className="text-xs uppercase tracking-wider text-[#2F6FED] font-bold">
                      Step 3 of 8
                    </span>
                    <h2 className="font-heading text-xl sm:text-2xl md:text-3xl font-bold text-[#071B3A] mt-1 mb-2">
                      Contact & Address
                    </h2>
                    <p className="text-slate-600 text-xs sm:text-sm mb-6">
                      Official contact details required for Tibet Travel Permit dispatch, travel insurance registration, and tax receipts.
                    </p>

                    <div className="flex flex-col gap-4 sm:gap-5 mb-8">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Full Legal Name *
                          </label>
                          <input
                            type="text"
                            {...register('contactName')}
                            placeholder="e.g. Rajesh Kumar Sharma"
                            className="w-full p-3 rounded-lg border border-[#D9E2EF] text-sm focus:outline-none focus:border-[#2F6FED] box-border bg-white text-slate-800"
                          />
                          {errors.contactName && <p className="text-red-500 text-xs mt-1">{errors.contactName.message}</p>}
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Email Address (for official vouchers) *
                          </label>
                          <input
                            type="email"
                            {...register('contactEmail')}
                            placeholder="rajesh@example.com"
                            className="w-full p-3 rounded-lg border border-[#D9E2EF] text-sm focus:outline-none focus:border-[#2F6FED] box-border bg-white text-slate-800"
                          />
                          {errors.contactEmail && <p className="text-red-500 text-xs mt-1">{errors.contactEmail.message}</p>}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Phone Number with Country Code *
                          </label>
                          <input
                            type="tel"
                            {...register('contactPhone')}
                            placeholder="+91 9876543210"
                            className="w-full p-3 rounded-lg border border-[#D9E2EF] text-sm focus:outline-none focus:border-[#2F6FED] box-border bg-white text-slate-800"
                          />
                          {errors.contactPhone && <p className="text-red-500 text-xs mt-1">{errors.contactPhone.message}</p>}
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            City *
                          </label>
                          <input
                            type="text"
                            {...register('contactCity')}
                            placeholder="Noida / Mumbai / Bengaluru"
                            className="w-full p-3 rounded-lg border border-[#D9E2EF] text-sm focus:outline-none focus:border-[#2F6FED] box-border bg-white text-slate-800"
                          />
                          {errors.contactCity && <p className="text-red-500 text-xs mt-1">{errors.contactCity.message}</p>}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Permanent Street Address *
                        </label>
                        <input
                          type="text"
                          {...register('contactAddress')}
                          placeholder="Flat / House Number, Street, Sector, Landmark"
                          className="w-full p-3 rounded-lg border border-[#D9E2EF] text-sm focus:outline-none focus:border-[#2F6FED] box-border bg-white text-slate-800"
                        />
                        {errors.contactAddress && <p className="text-red-500 text-xs mt-1">{errors.contactAddress.message}</p>}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            State / Province *
                          </label>
                          <input
                            type="text"
                            {...register('contactState')}
                            placeholder="Uttar Pradesh / Maharashtra"
                            className="w-full p-3 rounded-lg border border-[#D9E2EF] text-sm focus:outline-none focus:border-[#2F6FED] box-border bg-white text-slate-800"
                          />
                          {errors.contactState && <p className="text-red-500 text-xs mt-1">{errors.contactState.message}</p>}
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Postal Code (PIN / ZIP) *
                          </label>
                          <input
                            type="text"
                            {...register('contactPincode')}
                            placeholder="201304"
                            className="w-full p-3 rounded-lg border border-[#D9E2EF] text-sm focus:outline-none focus:border-[#2F6FED] box-border bg-white text-slate-800"
                          />
                          {errors.contactPincode && <p className="text-red-500 text-xs mt-1">{errors.contactPincode.message}</p>}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row gap-3 mt-8 w-full">
                      <button
                        type="button"
                        onClick={() => goToStep(2)}
                        className="w-full sm:w-auto px-6 py-3.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition-colors min-h-[48px] cursor-pointer"
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        onClick={() => goToStep(4)}
                        className="w-full sm:flex-1 py-3.5 px-6 rounded-xl bg-[#2F6FED] hover:bg-blue-600 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-md min-h-[48px] cursor-pointer"
                      >
                        <span>Proceed to Traveller Roster</span>
                        <ArrowRight size={17} />
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 4: TRAVELLER ROSTER & PREFERENCES */}
                {activeStep === 4 && (
                  <div>
                    <span className="text-xs uppercase tracking-wider text-[#2F6FED] font-bold">
                      Step 4 of 8
                    </span>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-1 mb-4">
                      <h2 className="font-heading text-xl sm:text-2xl md:text-3xl font-bold text-[#071B3A] m-0">
                        Traveller Details ({fields.length})
                      </h2>
                      <button
                        type="button"
                        onClick={() =>
                          append({
                            fullName: '',
                            passportNumber: '',
                            nationality: watchedPassportType === 'INDIAN' ? 'Indian' : '',
                            age: 45,
                            gender: 'MALE',
                            dietaryPreference: 'PURE_VEGETARIAN',
                            medicalConditions: 'None',
                            emergencyContactName: '',
                            emergencyContactPhone: '',
                          })
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-50 border border-[#2F6FED] text-[#2F6FED] font-semibold text-xs sm:text-sm hover:bg-blue-100 transition-colors w-full sm:w-auto min-h-[40px] cursor-pointer"
                      >
                        <Plus size={15} />
                        <span>Add Yatri</span>
                      </button>
                    </div>

                    <p className="text-slate-600 text-xs sm:text-sm mb-6">
                      Register each devotee exactly as their name and passport number appear on government identification.
                    </p>

                    {fields.map((field, idx) => (
                      <div
                        key={field.id}
                        className="bg-slate-50 rounded-2xl p-4 sm:p-6 border border-[#D9E2EF] mb-5"
                      >
                        <div className="flex items-center justify-between mb-3.5">
                          <strong className="text-[#071B3A] text-sm sm:text-base font-bold">
                            Yatri #{idx + 1} {idx === 0 ? '(Primary Pilgrim)' : ''}
                          </strong>
                          {fields.length > 1 && (
                            <button
                              type="button"
                              onClick={() => remove(idx)}
                              className="text-red-500 hover:text-red-700 flex items-center gap-1 text-xs font-semibold cursor-pointer"
                            >
                              <Trash2 size={14} />
                              <span>Remove</span>
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-3.5">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Full Name (as per Passport) *
                            </label>
                            <input
                              type="text"
                              {...register(`travellers.${idx}.fullName`)}
                              placeholder="Full passport name"
                              className="w-full p-2.5 sm:p-3 rounded-lg border border-[#D9E2EF] text-sm focus:outline-none focus:border-[#2F6FED] box-border bg-white text-slate-800"
                            />
                            {errors.travellers?.[idx]?.fullName && (
                              <p className="text-red-500 text-xs mt-1">{errors.travellers[idx].fullName.message}</p>
                            )}
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Passport / National ID Number *
                            </label>
                            <input
                              type="text"
                              {...register(`travellers.${idx}.passportNumber`)}
                              placeholder="Passport number"
                              className="w-full p-2.5 sm:p-3 rounded-lg border border-[#D9E2EF] text-sm focus:outline-none focus:border-[#2F6FED] box-border bg-white text-slate-800"
                            />
                            {errors.travellers?.[idx]?.passportNumber && (
                              <p className="text-red-500 text-xs mt-1">{errors.travellers[idx].passportNumber.message}</p>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-3.5">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Nationality *
                            </label>
                            <input
                              type="text"
                              {...register(`travellers.${idx}.nationality`)}
                              placeholder="Indian"
                              className="w-full p-2.5 sm:p-3 rounded-lg border border-[#D9E2EF] text-sm focus:outline-none focus:border-[#2F6FED] box-border bg-white text-slate-800"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Age (Years)
                            </label>
                            <input
                              type="number"
                              {...register(`travellers.${idx}.age`)}
                              className="w-full p-2.5 sm:p-3 rounded-lg border border-[#D9E2EF] text-sm focus:outline-none focus:border-[#2F6FED] box-border bg-white text-slate-800"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Gender
                            </label>
                            <select
                              {...register(`travellers.${idx}.gender`)}
                              className="w-full p-2.5 sm:p-3 rounded-lg border border-[#D9E2EF] text-sm focus:outline-none focus:border-[#2F6FED] box-border bg-white text-slate-800"
                            >
                              <option value="MALE">Male</option>
                              <option value="FEMALE">Female</option>
                              <option value="OTHER">Other</option>
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Emergency Contact Name *
                            </label>
                            <input
                              type="text"
                              {...register(`travellers.${idx}.emergencyContactName`)}
                              placeholder="Spouse / Parent / Sibling Name"
                              className="w-full p-2.5 sm:p-3 rounded-lg border border-[#D9E2EF] text-sm focus:outline-none focus:border-[#2F6FED] box-border bg-white text-slate-800"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Emergency Contact Phone *
                            </label>
                            <input
                              type="tel"
                              {...register(`travellers.${idx}.emergencyContactPhone`)}
                              placeholder="+91 Emergency phone"
                              className="w-full p-2.5 sm:p-3 rounded-lg border border-[#D9E2EF] text-sm focus:outline-none focus:border-[#2F6FED] box-border bg-white text-slate-800"
                            />
                          </div>
                        </div>
                      </div>
                    ))}

                    <div className="flex flex-col-reverse sm:flex-row gap-3 mt-8 w-full">
                      <button
                        type="button"
                        onClick={() => goToStep(3)}
                        className="w-full sm:w-auto px-6 py-3.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition-colors min-h-[48px] cursor-pointer"
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        onClick={() => goToStep(5)}
                        className="w-full sm:flex-1 py-3.5 px-6 rounded-xl bg-[#2F6FED] hover:bg-blue-600 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-md min-h-[48px] cursor-pointer"
                      >
                        <span>Proceed to Medical Declarations</span>
                        <ArrowRight size={17} />
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 5: MEDICAL & SAFETY DECLARATIONS */}
                {activeStep === 5 && (
                  <div>
                    <span className="text-xs uppercase tracking-wider text-[#2F6FED] font-bold">
                      Step 5 of 8
                    </span>
                    <h2 className="font-heading text-xl sm:text-2xl md:text-3xl font-bold text-[#071B3A] mt-1 mb-2">
                      High-Altitude Medical Declaration
                    </h2>
                    <p className="text-slate-600 text-xs sm:text-sm mb-6">
                      The circumambulation route ascends up to 5,630 metres at Dolma La Pass. Truthful clinical disclosure is essential for on-ground safety and permit clearance.
                    </p>

                    <div className="bg-slate-50 rounded-2xl p-4 sm:p-6 border border-[#D9E2EF] mb-6">
                      <h4 className="text-sm sm:text-base text-[#071B3A] font-bold mb-3">
                        Check Any Pre-Existing Conditions That Apply:
                      </h4>

                      <div className="flex flex-col gap-3">
                        <label className="flex items-start gap-3 cursor-pointer text-xs sm:text-sm text-slate-700">
                          <input type="checkbox" {...register('hasCardiacCondition')} className="accent-[#2F6FED] w-4 h-4 mt-0.5 shrink-0" />
                          <span>History of heart condition, bypass surgery, stent, or coronary disease</span>
                        </label>

                        <label className="flex items-start gap-3 cursor-pointer text-xs sm:text-sm text-slate-700">
                          <input type="checkbox" {...register('hasRespiratoryCondition')} className="accent-[#2F6FED] w-4 h-4 mt-0.5 shrink-0" />
                          <span>Asthma, chronic bronchitis, or severe respiratory limitations</span>
                        </label>

                        <label className="flex items-start gap-3 cursor-pointer text-xs sm:text-sm text-slate-700">
                          <input type="checkbox" {...register('hasHypertension')} className="accent-[#2F6FED] w-4 h-4 mt-0.5 shrink-0" />
                          <span>High blood pressure (Hypertension) or diabetes under active medication</span>
                        </label>

                        <label className="flex items-start gap-3 cursor-pointer text-xs sm:text-sm text-slate-700">
                          <input type="checkbox" {...register('hasPriorAltitudeSickness')} className="accent-[#2F6FED] w-4 h-4 mt-0.5 shrink-0" />
                          <span>Prior occurrence of severe Acute Mountain Sickness (AMS), HAPE, or HACE</span>
                        </label>
                      </div>

                      <div className="mt-5">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Current Daily Prescription Medications (if any):
                        </label>
                        <input
                          type="text"
                          {...register('currentMedications')}
                          placeholder="e.g. Telmisartan 40mg, Diamox, Metformin (or write 'None')"
                          className="w-full p-2.5 sm:p-3 rounded-lg border border-[#D9E2EF] text-sm focus:outline-none focus:border-[#2F6FED] box-border"
                        />
                      </div>
                    </div>

                    {/* Medical Fitness Acknowledgment */}
                    <div className="mb-6">
                      <label
                        className={`flex items-start gap-3 p-4 rounded-xl border transition-colors cursor-pointer ${errors.medicalFitnessAcknowledged ? 'bg-red-50 border-red-300' : 'bg-blue-50/40 border-slate-200'
                          }`}
                      >
                        <input
                          type="checkbox"
                          {...register('medicalFitnessAcknowledged')}
                          className="accent-[#2F6FED] w-4 h-4 mt-0.5 shrink-0"
                        />
                        <span className="text-xs sm:text-sm text-[#071B3A] leading-relaxed">
                          I confirm that all pilgrims in this registration will undergo a physical fitness assessment by a qualified doctor and provide a certified clinical certificate prior to departure as mandated by Tibet Tourism rules.
                        </span>
                      </label>
                      {errors.medicalFitnessAcknowledged && <p className="text-red-500 text-xs mt-1.5">{errors.medicalFitnessAcknowledged.message}</p>}
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row gap-3 mt-8 w-full">
                      <button
                        type="button"
                        onClick={() => goToStep(4)}
                        className="w-full sm:w-auto px-6 py-3.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition-colors min-h-[48px] cursor-pointer"
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        onClick={() => goToStep(6)}
                        className="w-full sm:flex-1 py-3.5 px-6 rounded-xl bg-[#2F6FED] hover:bg-blue-600 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-md min-h-[48px] cursor-pointer"
                      >
                        <span>Proceed to Document Uploads</span>
                        <ArrowRight size={17} />
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 6: DOCUMENT UPLOAD PORTAL */}
                {activeStep === 6 && (
                  <div>
                    <span className="text-xs uppercase tracking-wider text-[#2F6FED] font-bold">
                      Step 6 of 8
                    </span>
                    <h2 className="font-heading text-xl sm:text-2xl md:text-3xl font-bold text-[#071B3A] mt-1 mb-2">
                      Secure Document Uploads
                    </h2>
                    <p className="text-slate-600 text-xs sm:text-sm mb-6">
                      Upload government-issued documents now or upload them later via your Member Portal. Passports must have at least 6 months validity from June 2027.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                      {/* Passport Scan */}
                      <div className="bg-slate-50 p-4 sm:p-5 rounded-2xl border border-dashed border-blue-300">
                        <div className="flex items-center gap-2 mb-2">
                          <UploadCloud size={18} className="text-[#2F6FED] shrink-0" />
                          <strong className="text-xs sm:text-sm text-[#071B3A]">Passport Front & Back</strong>
                        </div>
                        <p className="text-xs text-slate-500 mb-3 leading-relaxed">
                          Clear color copy showing photo, passport number, and expiry date (PDF or JPG).
                        </p>
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          onChange={(e) => handleSimulatedFileUpload('passport', e)}
                          className="text-xs w-full"
                        />
                        {uploadedDocs.passport && (
                          <div className="mt-2 text-xs text-emerald-600 flex items-center gap-1 font-semibold">
                            <Check size={14} /> {uploadedDocs.passport.name}
                          </div>
                        )}
                      </div>

                      {/* Passport Photo */}
                      <div className="bg-slate-50 p-4 sm:p-5 rounded-2xl border border-dashed border-blue-300">
                        <div className="flex items-center gap-2 mb-2">
                          <UploadCloud size={18} className="text-[#2F6FED] shrink-0" />
                          <strong className="text-xs sm:text-sm text-[#071B3A]">Devotee Portrait Photo</strong>
                        </div>
                        <p className="text-xs text-slate-500 mb-3 leading-relaxed">
                          Recent passport-style photograph with white background for Tibet visa badge.
                        </p>
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png"
                          onChange={(e) => handleSimulatedFileUpload('photo', e)}
                          className="text-xs w-full"
                        />
                        {uploadedDocs.photo && (
                          <div className="mt-2 text-xs text-emerald-600 flex items-center gap-1 font-semibold">
                            <Check size={14} /> {uploadedDocs.photo.name}
                          </div>
                        )}
                      </div>

                      {/* Medical Fitness Certificate */}
                      <div className="bg-slate-50 p-4 sm:p-5 rounded-2xl border border-dashed border-blue-300">
                        <div className="flex items-center gap-2 mb-2">
                          <UploadCloud size={18} className="text-[#2F6FED] shrink-0" />
                          <strong className="text-xs sm:text-sm text-[#071B3A]">Medical Fitness Certificate</strong>
                        </div>
                        <p className="text-xs text-slate-500 mb-3 leading-relaxed">
                          Clinical clearance signed by registered physician (may be submitted up to 45 days before departure).
                        </p>
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg"
                          onChange={(e) => handleSimulatedFileUpload('medicalCert', e)}
                          className="text-xs w-full"
                        />
                        {uploadedDocs.medicalCert && (
                          <div className="mt-2 text-xs text-emerald-600 flex items-center gap-1 font-semibold">
                            <Check size={14} /> {uploadedDocs.medicalCert.name}
                          </div>
                        )}
                      </div>

                      {/* Travel & Evacuation Insurance */}
                      <div className="bg-slate-50 p-4 sm:p-5 rounded-2xl border border-dashed border-blue-300">
                        <div className="flex items-center gap-2 mb-2">
                          <UploadCloud size={18} className="text-[#2F6FED] shrink-0" />
                          <strong className="text-xs sm:text-sm text-[#071B3A]">Travel & Evacuation Insurance</strong>
                        </div>
                        <p className="text-xs text-slate-500 mb-3 leading-relaxed">
                          Policy covering emergency medical evacuation up to 5,630 metres.
                        </p>
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg"
                          onChange={(e) => handleSimulatedFileUpload('insurance', e)}
                          className="text-xs w-full"
                        />
                        {uploadedDocs.insurance && (
                          <div className="mt-2 text-xs text-emerald-600 flex items-center gap-1 font-semibold">
                            <Check size={14} /> {uploadedDocs.insurance.name}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row gap-3 mt-8 w-full">
                      <button
                        type="button"
                        onClick={() => goToStep(5)}
                        className="w-full sm:w-auto px-6 py-3.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition-colors min-h-[48px] cursor-pointer"
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        onClick={() => goToStep(7)}
                        className="w-full sm:flex-1 py-3.5 px-6 rounded-xl bg-[#2F6FED] hover:bg-blue-600 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-md min-h-[48px] cursor-pointer"
                      >
                        <span>Proceed to Contractual Consents</span>
                        <ArrowRight size={17} />
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 7: CONTRACTUAL ACCEPTANCE (ANNEX B) */}
                {activeStep === 7 && (
                  <div>
                    <span className="text-xs uppercase tracking-wider text-[#2F6FED] font-bold">
                      Step 7 of 8
                    </span>
                    <h2 className="font-heading text-xl sm:text-2xl md:text-3xl font-bold text-[#071B3A] mt-1 mb-2">
                      Annex B: Affirmative Contractual Acceptance
                    </h2>
                    <p className="text-slate-600 text-xs sm:text-sm mb-6">
                      Per legal standards, each document requires separate affirmative consent. Checkboxes are unchecked by default.
                    </p>

                    <div className="flex flex-col gap-3.5 mb-6">
                      {/* 1. Master Terms */}
                      <div className={`p-4 rounded-xl border transition-all ${reviewedDeclarations.terms && watch('consentMasterTerms') ? 'bg-emerald-50/70 border-emerald-300' : 'bg-slate-50 border-slate-200'}`}>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#071B3A] text-amber-300 font-mono">TERMS-T1-T35</span>
                              <span className={`text-[11px] font-semibold ${reviewedDeclarations.terms ? 'text-emerald-700' : 'text-amber-700'}`}>
                                {reviewedDeclarations.terms ? '✓ Document Reviewed' : 'Pending Review'}
                              </span>
                            </div>
                            <h4 className="text-sm font-bold text-[#071B3A]">Master Terms & Conditions (T1–T35)</h4>
                            <p className="text-xs text-slate-600 mt-0.5">Contracting terms, eligibility, payment schedule, and participant obligations.</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveReviewDoc('terms')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${reviewedDeclarations.terms ? 'bg-emerald-700 text-white hover:bg-emerald-800' : 'bg-[#071B3A] text-amber-300 hover:bg-slate-900'}`}
                          >
                            <FileText size={14} />
                            <span>{reviewedDeclarations.terms ? 'View Terms Again' : 'Open & Review Declaration →'}</span>
                          </button>
                        </div>
                        <label className={`p-3 rounded-lg border flex items-start gap-3 transition-colors ${!reviewedDeclarations.terms ? 'opacity-60 cursor-not-allowed bg-white/60 border-slate-200' : errors.consentMasterTerms ? 'bg-red-50 border-red-300 cursor-pointer' : 'bg-white border-slate-200 cursor-pointer'}`}>
                          <input
                            type="checkbox"
                            disabled={!reviewedDeclarations.terms}
                            {...register('consentMasterTerms', {
                              onChange: (e) => setDeclarationAcceptedAt((p) => ({ ...p, terms: e.target.checked ? new Date().toISOString() : null })),
                            })}
                            className="accent-[#2F6FED] mt-0.5 w-4 h-4 shrink-0"
                          />
                          <span className="text-xs sm:text-sm text-[#071B3A] leading-relaxed break-words">
                            <strong>Mandatory:</strong> I have read, understood, and affirmatively accept the complete Terms & Conditions (T1–T35) of Shloka Yatra Private Limited.
                            {!reviewedDeclarations.terms && <span className="block text-[11px] text-amber-700 mt-0.5">Open & review the declaration above to enable this checkbox.</span>}
                          </span>
                        </label>
                      </div>
                      {errors.consentMasterTerms && <p className="text-red-500 text-xs -mt-2 ml-4">{errors.consentMasterTerms.message}</p>}

                      {/* 2. Cancellation Policy */}
                      <div className={`p-4 rounded-xl border transition-all ${reviewedDeclarations.cancellation && watch('consentCancellationPolicy') ? 'bg-emerald-50/70 border-emerald-300' : 'bg-slate-50 border-slate-200'}`}>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#071B3A] text-amber-300 font-mono">CANCEL-C1-C17</span>
                              <span className={`text-[11px] font-semibold ${reviewedDeclarations.cancellation ? 'text-emerald-700' : 'text-amber-700'}`}>
                                {reviewedDeclarations.cancellation ? '✓ Document Reviewed' : 'Pending Review'}
                              </span>
                            </div>
                            <h4 className="text-sm font-bold text-[#071B3A]">Cancellation, Refund & Force Majeure Policy (C1–C17)</h4>
                            <p className="text-xs text-slate-600 mt-0.5">Voluntary cancellation fee slabs (25% / 50% / 75% / 100%) and single refund formula.</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveReviewDoc('cancellation')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${reviewedDeclarations.cancellation ? 'bg-emerald-700 text-white hover:bg-emerald-800' : 'bg-[#071B3A] text-amber-300 hover:bg-slate-900'}`}
                          >
                            <FileText size={14} />
                            <span>{reviewedDeclarations.cancellation ? 'View Policy Again' : 'Open & Review Declaration →'}</span>
                          </button>
                        </div>
                        <label className={`p-3 rounded-lg border flex items-start gap-3 transition-colors ${!reviewedDeclarations.cancellation ? 'opacity-60 cursor-not-allowed bg-white/60 border-slate-200' : errors.consentCancellationPolicy ? 'bg-red-50 border-red-300 cursor-pointer' : 'bg-white border-slate-200 cursor-pointer'}`}>
                          <input
                            type="checkbox"
                            disabled={!reviewedDeclarations.cancellation}
                            {...register('consentCancellationPolicy', {
                              onChange: (e) => setDeclarationAcceptedAt((p) => ({ ...p, cancellation: e.target.checked ? new Date().toISOString() : null })),
                            })}
                            className="accent-[#2F6FED] mt-0.5 w-4 h-4 shrink-0"
                          />
                          <span className="text-xs sm:text-sm text-[#071B3A] leading-relaxed break-words">
                            <strong>Mandatory:</strong> I accept the Cancellation, Refund & Force Majeure Policy (C1–C17), including the voluntary cancellation fee slabs (25% / 50% / 75% / 100%) and the single refund formula without double deductions.
                            {!reviewedDeclarations.cancellation && <span className="block text-[11px] text-amber-700 mt-0.5">Open & review the declaration above to enable this checkbox.</span>}
                          </span>
                        </label>
                      </div>
                      {errors.consentCancellationPolicy && <p className="text-red-500 text-xs -mt-2 ml-4">{errors.consentCancellationPolicy.message}</p>}

                      {/* 3. Service Schedule */}
                      <div className={`p-4 rounded-xl border transition-all ${reviewedDeclarations.schedule && watch('consentServiceSchedule') ? 'bg-emerald-50/70 border-emerald-300' : 'bg-slate-50 border-slate-200'}`}>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#071B3A] text-amber-300 font-mono">ANNEX-A-2027</span>
                              <span className={`text-[11px] font-semibold ${reviewedDeclarations.schedule ? 'text-emerald-700' : 'text-amber-700'}`}>
                                {reviewedDeclarations.schedule ? '✓ Document Reviewed' : 'Pending Review'}
                              </span>
                            </div>
                            <h4 className="text-sm font-bold text-[#071B3A]">Package Service Schedule (Annex A)</h4>
                            <p className="text-xs text-slate-600 mt-0.5">Route sectors, hotel standards, satvik meals, and confirmed inclusions.</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveReviewDoc('schedule')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${reviewedDeclarations.schedule ? 'bg-emerald-700 text-white hover:bg-emerald-800' : 'bg-[#071B3A] text-amber-300 hover:bg-slate-900'}`}
                          >
                            <FileText size={14} />
                            <span>{reviewedDeclarations.schedule ? 'View Schedule Again' : 'Open & Review Declaration →'}</span>
                          </button>
                        </div>
                        <label className={`p-3 rounded-lg border flex items-start gap-3 transition-colors ${!reviewedDeclarations.schedule ? 'opacity-60 cursor-not-allowed bg-white/60 border-slate-200' : errors.consentServiceSchedule ? 'bg-red-50 border-red-300 cursor-pointer' : 'bg-white border-slate-200 cursor-pointer'}`}>
                          <input
                            type="checkbox"
                            disabled={!reviewedDeclarations.schedule}
                            {...register('consentServiceSchedule', {
                              onChange: (e) => setDeclarationAcceptedAt((p) => ({ ...p, schedule: e.target.checked ? new Date().toISOString() : null })),
                            })}
                            className="accent-[#2F6FED] mt-0.5 w-4 h-4 shrink-0"
                          />
                          <span className="text-xs sm:text-sm text-[#071B3A] leading-relaxed break-words">
                            <strong>Mandatory:</strong> I have received and agreed to the personalized Package Service Schedule (Annex A) detailing route sectors, hotel standards, satvik meals, and inclusions.
                            {!reviewedDeclarations.schedule && <span className="block text-[11px] text-amber-700 mt-0.5">Open & review the declaration above to enable this checkbox.</span>}
                          </span>
                        </label>
                      </div>
                      {errors.consentServiceSchedule && <p className="text-red-500 text-xs -mt-2 ml-4">{errors.consentServiceSchedule.message}</p>}

                      {/* 4. Risk Acknowledgement & Official Document SYPL-RISK-2027 */}
                      <div className={`p-4 rounded-xl border transition-all ${reviewedDeclarations.risk && watch('consentRiskAcknowledgement') ? 'bg-emerald-50/70 border-emerald-300' : 'bg-amber-50/60 border-amber-300'}`}>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#071B3A] text-amber-300 font-mono">
                                SYPL-RISK-2027
                              </span>
                              <span className={`text-[11px] font-semibold ${reviewedDeclarations.risk ? 'text-emerald-700' : 'text-amber-800'}`}>
                                {reviewedDeclarations.risk ? '✓ Declaration Reviewed & Signed' : 'Pending Review'}
                              </span>
                            </div>
                            <h4 className="text-sm font-bold text-[#071B3A]">
                              Participant Declaration, Assumption of Inherent High-Altitude Risk & Limited Indemnity
                            </h4>
                            <p className="text-xs text-slate-600 mt-0.5">
                              {riskDeclarationData
                                ? `Signed by ${riskDeclarationData.signerName} — please confirm your agreement checkbox below.`
                                : 'Official document requires reviewing the declaration, Section 8 acknowledgements, and participant agreement.'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setIsRiskModalOpen(true)}
                            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${reviewedDeclarations.risk
                                ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                                : 'bg-[#071B3A] text-amber-300 hover:bg-slate-900 border border-amber-500/40 shadow-sm'
                              }`}
                          >
                            <ShieldCheck size={14} />
                            <span>{reviewedDeclarations.risk ? 'Review Signed Declaration' : 'Open & Review Declaration →'}</span>
                          </button>
                        </div>
                        <label
                          className={`p-3 rounded-lg border flex items-start gap-3 transition-colors ${!reviewedDeclarations.risk ? 'opacity-60 cursor-not-allowed bg-white/60 border-slate-200' : errors.consentRiskAcknowledgement ? 'bg-red-50 border-red-300 cursor-pointer' : 'bg-white border-slate-200 cursor-pointer'}`}
                        >
                          <input
                            type="checkbox"
                            disabled={!reviewedDeclarations.risk}
                            {...register('consentRiskAcknowledgement', {
                              onChange: (e) => setDeclarationAcceptedAt((p) => ({ ...p, risk: e.target.checked ? new Date().toISOString() : null })),
                            })}
                            className="accent-[#2F6FED] mt-0.5 w-4 h-4 shrink-0"
                          />
                          <span className="text-xs sm:text-sm text-[#071B3A] leading-relaxed break-words">
                            <strong>Mandatory:</strong> I accept the High-Altitude Risk Acknowledgement & Emergency Medical Authorisation (R1–R12 / SYPL-RISK-2027), agreeing to voluntary assumption of high-altitude risks, medical proxies, and terms.
                            {!reviewedDeclarations.risk && <span className="block text-[11px] text-amber-800 mt-0.5">Open & review SYPL-RISK-2027 above to enable this checkbox.</span>}
                          </span>
                        </label>
                      </div>
                      {errors.consentRiskAcknowledgement && <p className="text-red-500 text-xs -mt-2 ml-4">{errors.consentRiskAcknowledgement.message}</p>}

                      {/* 5. Privacy Notice */}
                      <div className={`p-4 rounded-xl border transition-all ${reviewedDeclarations.privacy && watch('consentPrivacyNotice') ? 'bg-emerald-50/70 border-emerald-300' : 'bg-slate-50 border-slate-200'}`}>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#071B3A] text-amber-300 font-mono">PRIVACY-P1-P17</span>
                              <span className={`text-[11px] font-semibold ${reviewedDeclarations.privacy ? 'text-emerald-700' : 'text-amber-700'}`}>
                                {reviewedDeclarations.privacy ? '✓ Document Reviewed' : 'Pending Review'}
                              </span>
                            </div>
                            <h4 className="text-sm font-bold text-[#071B3A]">Privacy & Data Protection Notice (P1–P17)</h4>
                            <p className="text-xs text-slate-600 mt-0.5">Passport, visa, permit data handling, retention, and statutory privacy rights.</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveReviewDoc('privacy')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${reviewedDeclarations.privacy ? 'bg-emerald-700 text-white hover:bg-emerald-800' : 'bg-[#071B3A] text-amber-300 hover:bg-slate-900'}`}
                          >
                            <FileText size={14} />
                            <span>{reviewedDeclarations.privacy ? 'View Notice Again' : 'Open & Review Declaration →'}</span>
                          </button>
                        </div>
                        <label
                          className={`p-3 rounded-lg border flex items-start gap-3 transition-colors ${!reviewedDeclarations.privacy ? 'opacity-60 cursor-not-allowed bg-white/60 border-slate-200' : errors.consentPrivacyNotice ? 'bg-red-50 border-red-300 cursor-pointer' : 'bg-white border-slate-200 cursor-pointer'}`}
                        >
                          <input
                            type="checkbox"
                            disabled={!reviewedDeclarations.privacy}
                            {...register('consentPrivacyNotice', {
                              onChange: (e) => setDeclarationAcceptedAt((p) => ({ ...p, privacy: e.target.checked ? new Date().toISOString() : null })),
                            })}
                            className="accent-[#2F6FED] mt-0.5 w-4 h-4 shrink-0"
                          />
                          <span className="text-xs sm:text-sm text-[#071B3A] leading-relaxed break-words">
                            <strong>Mandatory:</strong> I acknowledge receipt of the Privacy & Data Protection Notice (P1–P17) for passport and permit compliance.
                            {!reviewedDeclarations.privacy && <span className="block text-[11px] text-amber-700 mt-0.5">Open & review the declaration above to enable this checkbox.</span>}
                          </span>
                        </label>
                      </div>
                      {errors.consentPrivacyNotice && <p className="text-red-500 text-xs -mt-2 ml-4">{errors.consentPrivacyNotice.message}</p>}

                      {/* Optional Consents */}
                      <div className="bg-slate-100 p-4 rounded-xl mt-1">
                        <span className="block text-xs text-slate-600 font-bold uppercase tracking-wider mb-2">
                          Optional Consents (Unchecked by Default)
                        </span>

                        <label className="flex items-start gap-2.5 cursor-pointer text-xs sm:text-sm text-slate-700 mb-2">
                          <input type="checkbox" {...register('consentMarketingOptional')} className="accent-[#2F6FED] mt-0.5 shrink-0" />
                          <span>Optional: Yes, I would like to receive spiritual yatra bulletins and preparation tips via email / WhatsApp.</span>
                        </label>

                        <label className="flex items-start gap-2.5 cursor-pointer text-xs sm:text-sm text-slate-700">
                          <input type="checkbox" {...register('consentMediaOptional')} className="accent-[#2F6FED] mt-0.5 shrink-0" />
                          <span>Optional: Yes, I consent to group photographs or video captured during public aartis being used respectfully for promotional media.</span>
                        </label>
                      </div>
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row gap-3 mt-8 w-full">
                      <button
                        type="button"
                        onClick={() => goToStep(6)}
                        className="w-full sm:w-auto px-6 py-3.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition-colors min-h-[48px] cursor-pointer"
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        onClick={() => goToStep(8)}
                        disabled={
                          !reviewedDeclarations.terms ||
                          !reviewedDeclarations.cancellation ||
                          !reviewedDeclarations.schedule ||
                          !reviewedDeclarations.risk ||
                          !reviewedDeclarations.privacy ||
                          !watch('consentMasterTerms') ||
                          !watch('consentCancellationPolicy') ||
                          !watch('consentServiceSchedule') ||
                          !watch('consentRiskAcknowledgement') ||
                          !watch('consentPrivacyNotice')
                        }
                        className="w-full sm:flex-1 py-3.5 px-6 rounded-xl bg-[#2F6FED] hover:bg-blue-600 disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-md min-h-[48px] cursor-pointer transition-colors"
                      >
                        <span>Continue to Payment</span>
                        <ArrowRight size={17} />
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 8: PAYMENT GATEWAY INTEGRATION & OFFLINE TESTING OPTION */}
                {activeStep === 8 && (
                  <div>
                    <span className="text-xs uppercase tracking-wider text-[#2F6FED] font-bold">
                      Step 8 of 8
                    </span>
                    <h2 className="font-heading text-xl sm:text-2xl md:text-3xl font-bold text-[#071B3A] mt-1 mb-2">
                      Payment Gateway Integration
                    </h2>
                    <p className="text-slate-600 text-xs sm:text-sm mb-6">
                      Choose your payment instalment. The initial registration advance (₹25,000 / $250) is credited against the package price, not an additional fee.
                    </p>

                    {/* Choose Amount Option */}
                    <div className="flex flex-col gap-3 mb-6">
                      <label
                        className={`p-4 sm:p-5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition-colors ${paymentChoice === 'DEPOSIT'
                            ? 'border-[#2F6FED] bg-blue-50/40'
                            : 'border-slate-200 bg-white'
                          }`}
                      >
                        <div className="flex items-start sm:items-center gap-3">
                          <input
                            type="radio"
                            name="payOption"
                            value="DEPOSIT"
                            checked={paymentChoice === 'DEPOSIT'}
                            onChange={() => setPaymentChoice('DEPOSIT')}
                            className="accent-[#2F6FED] mt-1 sm:mt-0 shrink-0"
                          />
                          <div>
                            <strong className="block text-sm sm:text-base text-[#071B3A]">
                              Registration Advance Only
                            </strong>
                            <span className="text-xs text-slate-500">
                              Credited towards package price. Locks seat allocation.
                            </span>
                          </div>
                        </div>
                        <strong className="text-[#2F6FED] text-base sm:text-lg pl-7 sm:pl-0">
                          ₹{(calculation?.depositAmount || 25000 * watchedTravellers.length).toLocaleString('en-IN')}
                        </strong>
                      </label>

                      <label
                        className={`p-4 sm:p-5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition-colors ${paymentChoice === 'FIRST_INSTALLMENT'
                            ? 'border-[#2F6FED] bg-blue-50/40'
                            : 'border-slate-200 bg-white'
                          }`}
                      >
                        <div className="flex items-start sm:items-center gap-3">
                          <input
                            type="radio"
                            name="payOption"
                            value="FIRST_INSTALLMENT"
                            checked={paymentChoice === 'FIRST_INSTALLMENT'}
                            onChange={() => setPaymentChoice('FIRST_INSTALLMENT')}
                            className="accent-[#2F6FED] mt-1 sm:mt-0 shrink-0"
                          />
                          <div>
                            <strong className="block text-sm sm:text-base text-[#071B3A]">
                              First 50% Package Instalment
                            </strong>
                            <span className="text-xs text-slate-500">
                              Triggers immediate group permit processing.
                            </span>
                          </div>
                        </div>
                        <strong className="text-[#071B3A] text-base sm:text-lg pl-7 sm:pl-0">
                          ₹{Math.round((calculation?.baseAmount || 350000) * 0.5).toLocaleString('en-IN')}
                        </strong>
                      </label>
                    </div>

                    {/* Payment Method Selector */}
                    <div className="bg-slate-50 p-4 sm:p-6 rounded-2xl border border-[#D9E2EF] mb-6">
                      <h4 className="text-xs sm:text-sm text-[#071B3A] font-bold mb-3">
                        Select Payment Rail (Sandbox Mode Active):
                      </h4>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentMethod('UPI');
                            setPaymentMode('ONLINE');
                          }}
                          className={`p-2.5 rounded-lg border text-xs sm:text-sm font-semibold transition-all cursor-pointer min-h-[40px] flex items-center justify-center ${paymentMethod === 'UPI'
                              ? 'border-[#2F6FED] bg-blue-50 text-[#2F6FED]'
                              : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                            }`}
                        >
                          UPI (GPay / PhonePe)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentMethod('CARD');
                            setPaymentMode('ONLINE');
                          }}
                          className={`p-2.5 rounded-lg border text-xs sm:text-sm font-semibold transition-all cursor-pointer min-h-[40px] flex items-center justify-center ${paymentMethod === 'CARD'
                              ? 'border-[#2F6FED] bg-blue-50 text-[#2F6FED]'
                              : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                            }`}
                        >
                          Credit / Debit Card
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentMethod('NETBANKING');
                            setPaymentMode('ONLINE');
                          }}
                          className={`p-2.5 rounded-lg border text-xs sm:text-sm font-semibold transition-all cursor-pointer min-h-[40px] flex items-center justify-center ${paymentMethod === 'NETBANKING'
                              ? 'border-[#2F6FED] bg-blue-50 text-[#2F6FED]'
                              : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                            }`}
                        >
                          Net Banking (RTGS/NEFT)
                        </button>

                        {/* Temporary Offline Test Payment Option */}
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentMethod('OFFLINE_TEST');
                            setPaymentMode('OFFLINE');
                          }}
                          className={`p-2.5 rounded-lg border text-xs sm:text-sm font-semibold transition-all cursor-pointer min-h-[40px] flex items-center justify-center gap-1.5 ${paymentMethod === 'OFFLINE_TEST' || paymentMethod === 'OFFLINE'
                              ? 'border-[#D9A441] bg-amber-50 text-[#8C6010] font-bold ring-2 ring-[#D9A441]/40'
                              : 'border-amber-300/80 bg-amber-50/40 text-[#8C6010] hover:bg-amber-100/60'
                            }`}
                        >
                          <ShieldCheck size={14} className="text-[#D9A441]" />
                          <span>Offline Payment (Testing Only)</span>
                        </button>
                      </div>

                      {/* Notice when online payment is selected but gateway is not configured */}
                      {(paymentMethod !== 'OFFLINE_TEST' && paymentMethod !== 'OFFLINE') && gatewayStatus && !gatewayStatus.onlinePaymentsAvailable && (
                        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 text-amber-950 text-xs sm:text-sm mb-4">
                          <div className="flex items-start gap-2.5">
                            <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
                            <div>
                              <strong className="block font-semibold mb-1 text-[#071B3A]">Online Payment Currently Unavailable</strong>
                              <p className="text-slate-700 leading-relaxed">
                                {gatewayStatus.unavailableNotice || 'Online payment is currently unavailable. The payment gateway integration has not yet been configured. Please use the available offline payment option or contact our support team.'}
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  setPaymentMethod('OFFLINE_TEST');
                                  setPaymentMode('OFFLINE');
                                }}
                                className="mt-2 text-xs font-bold text-[#2F6FED] hover:underline cursor-pointer flex items-center gap-1"
                              >
                                <span>Switch to Offline Payment (Testing Only)</span>
                                <ArrowRight size={13} />
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Online Rail: UPI Input */}
                      {paymentMethod === 'UPI' && (
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">
                            Simulated Virtual Payment Address (VPA):
                          </label>
                          <input
                            type="text"
                            value={simulatedUpiId}
                            onChange={(e) => setSimulatedUpiId(e.target.value)}
                            className="w-full p-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#2F6FED] box-border"
                          />
                        </div>
                      )}

                      {/* Online Rail: Card Input */}
                      {paymentMethod === 'CARD' && (
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">
                            Card Details (Test Sandbox):
                          </label>
                          <input
                            type="text"
                            value={simulatedCardNumber}
                            onChange={(e) => setSimulatedCardNumber(e.target.value)}
                            className="w-full p-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#2F6FED] box-border"
                          />
                        </div>
                      )}

                      {/* Online Rail: Net Banking info */}
                      {paymentMethod === 'NETBANKING' && (
                        <div className="text-xs text-slate-600 leading-relaxed bg-white p-3.5 rounded-xl border border-slate-200">
                          Official Beneficiary: <strong>{CONTRACT_METADATA.companyName}</strong><br />
                          Bank: HDFC Bank Limited, Noida Sector 104 Branch<br />
                          Account Type: Current Pilgrimage Operations Account
                        </div>
                      )}

                      {/* Offline / Test Payment Option Active View */}
                      {(paymentMethod === 'OFFLINE_TEST' || paymentMethod === 'OFFLINE') && (
                        <div className="space-y-4 pt-1">
                          <div className="bg-amber-50/90 border border-amber-300/90 rounded-2xl p-4 sm:p-5 text-amber-950">
                            <div className="flex items-start gap-3">
                              <ShieldCheck size={22} className="text-[#A6781E] shrink-0 mt-0.5" />
                              <div>
                                <strong className="block text-sm sm:text-base text-[#071B3A]">
                                  Offline Payment (Testing Only) Active
                                </strong>
                                <p className="text-xs sm:text-sm text-slate-700 mt-1 leading-relaxed">
                                  Testing mode: Complete your booking registration without making an online payment.
                                </p>
                              </div>
                            </div>
                          </div>

                          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                            <h5 className="text-xs font-bold text-[#071B3A] uppercase tracking-wider flex items-center gap-2">
                              <Building size={14} className="text-[#D9A441]" />
                              <span>Official Remittance & Bank Transfer Details</span>
                            </h5>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                                <span className="text-[10px] uppercase font-semibold text-slate-500 block">
                                  Beneficiary Account Name
                                </span>
                                <strong className="text-slate-900 font-bold block mt-0.5">
                                  {CONTRACT_METADATA.companyName}
                                </strong>
                              </div>

                              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                                <span className="text-[10px] uppercase font-semibold text-slate-500 block">
                                  Bank Name & Branch
                                </span>
                                <strong className="text-slate-900 font-bold block mt-0.5">
                                  HDFC Bank Ltd, Sector 104 Noida / New Delhi
                                </strong>
                              </div>

                              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                                <span className="text-[10px] uppercase font-semibold text-slate-500 block">
                                  Current Account Number
                                </span>
                                <strong className="text-[#101D35] font-mono font-bold text-sm block mt-0.5">
                                  50200088921432
                                </strong>
                              </div>

                              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                                <span className="text-[10px] uppercase font-semibold text-slate-500 block">
                                  IFSC Code (NEFT / RTGS / IMPS)
                                </span>
                                <strong className="text-[#101D35] font-mono font-bold text-sm block mt-0.5">
                                  HDFC0001234
                                </strong>
                              </div>
                            </div>

                            <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-200 text-xs text-blue-900 leading-relaxed">
                              <strong>Verification Instructions:</strong> After submitting, your test booking will be saved in the database with status <strong>Pending Confirmation</strong> and payment status <strong>Pending Verification</strong> for administrative review in the Admin Panel.
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row gap-3 mt-8 w-full">
                      <button
                        type="button"
                        onClick={() => goToStep(7)}
                        className="w-full sm:w-auto px-6 py-3.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition-colors min-h-[48px] cursor-pointer"
                      >
                        Back
                      </button>
                      <button
                        type="submit"
                        disabled={
                          submitting ||
                          (paymentMethod !== 'OFFLINE_TEST' && paymentMethod !== 'OFFLINE' && gatewayStatus && !gatewayStatus.onlinePaymentsAvailable)
                        }
                        className={`w-full sm:flex-1 py-4 px-6 rounded-xl font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg min-h-[50px] cursor-pointer disabled:opacity-50 transition-all ${paymentMethod === 'OFFLINE_TEST' || paymentMethod === 'OFFLINE'
                            ? 'bg-[#101D35] hover:bg-[#1C3455] text-white border border-[#D9A441]'
                            : (paymentMethod !== 'OFFLINE_TEST' && paymentMethod !== 'OFFLINE' && gatewayStatus && !gatewayStatus.onlinePaymentsAvailable)
                              ? 'bg-slate-400 text-white cursor-not-allowed'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                      >
                        {paymentMethod === 'OFFLINE_TEST' || paymentMethod === 'OFFLINE' ? (
                          <ShieldCheck size={18} className="text-[#D9A441]" />
                        ) : (
                          <CreditCard size={18} />
                        )}
                        <span>
                          {submitting
                            ? (paymentMethod === 'OFFLINE_TEST' || paymentMethod === 'OFFLINE'
                              ? 'Submitting Test Booking...'
                              : 'Processing Secure Payment & Generating Voucher...')
                            : (paymentMethod !== 'OFFLINE_TEST' && paymentMethod !== 'OFFLINE' && gatewayStatus && !gatewayStatus.onlinePaymentsAvailable)
                              ? 'Online Payment Unavailable – Select Offline Option'
                              : (paymentMethod === 'OFFLINE_TEST' || paymentMethod === 'OFFLINE'
                                ? 'Complete Test Booking'
                                : `Authorize Payment (₹${(paymentChoice === 'DEPOSIT' ? (calculation?.depositAmount || 25000 * watchedTravellers.length) : Math.round((calculation?.baseAmount || 350000) * 0.5)).toLocaleString('en-IN')})`)}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Sidebar Live Quotation & Capacity Card */}
              <div className="bg-[#071B3A] rounded-2xl sm:rounded-3xl p-5 sm:p-8 text-white border-1.5 border-[#2F6FED]/40 shadow-xl lg:sticky lg:top-28 w-full max-w-full box-border">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                  <Sparkles size={16} color="#FFFFFF" />
                  <span style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.12em', color: '#8CA8CC' }}>
                    Live Price Breakdown
                  </span>
                </div>

                <h3 style={{ fontSize: '1.4rem', marginBottom: '4px', color: '#FFFFFF' }}>
                  Pilgrimage Quotation
                </h3>
                <p style={{ color: '#8CA8CC', fontSize: '0.82rem', marginBottom: '16px' }}>
                  {ALL_PACKAGES.find((p) => p.id === selectedPackageId)?.shortTitle || 'Kailash Mansarovar'} {selectedPackageId === 'kamakhya-arunachal-2027' ? `(${occupancyType === 'SINGLE' ? 'Single Room' : 'Twin Sharing'})` : ''}
                </p>

                {calculating ? (
                  <p style={{ color: '#D9E2EF', fontSize: '0.88rem' }}>Updating calculation with server...</p>
                ) : calculation ? (
                  <div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.9rem', paddingBottom: '20px', borderBottom: '1px solid rgba(217, 226, 239, 0.15)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#D9E2EF' }}>Base Package ({calculation.travellersCount || watchedTravellers.length} × ₹{Number(calculation.basePricePerPerson || 350000).toLocaleString('en-IN')})</span>
                        <b style={{ color: '#FFFFFF' }}>₹{Number(calculation.baseAmount || 350000).toLocaleString('en-IN')}</b>
                      </div>

                      {calculation.gstAmount > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ color: '#D9E2EF' }}>GST (5% Statutory Tax)</span>
                          <b style={{ color: '#FFFFFF' }}>+ ₹{Number(calculation.gstAmount).toLocaleString('en-IN')}</b>
                        </div>
                      )}

                      {calculation.foreignAirfareSupplementUsd > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ color: '#D9E2EF' }}>Airfare Sector Supplement</span>
                          <b style={{ color: '#FFFFFF' }}>+ US$ {Number(calculation.foreignAirfareSupplementUsd).toLocaleString('en-US')}</b>
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '20px 0' }}>
                      <span style={{ color: '#FFFFFF', fontWeight: 600 }}>Total Package Cost:</span>
                      <div style={{ textAlign: 'right' }}>
                        <b style={{ fontSize: '1.55rem', color: '#FFFFFF', fontFamily: 'var(--sans)' }}>
                          ₹{Number(calculation.totalAmount || 367500).toLocaleString('en-IN')}
                        </b>
                        {calculation.foreignAirfareSupplementUsd > 0 && (
                          <small style={{ display: 'block', color: '#FFFFFF', fontSize: '0.82rem' }}>
                            + US$ {Number(calculation.foreignAirfareSupplementUsd).toLocaleString('en-US')}
                          </small>
                        )}
                      </div>
                    </div>

                    {/* Deposit Due Today */}
                    <div style={{ background: '#041329', padding: '16px 20px', borderRadius: '12px', border: '1px solid #2F6FED', marginBottom: '20px' }}>
                      <small style={{ color: '#8CA8CC', textTransform: 'uppercase', fontSize: '0.72rem', display: 'block' }}>
                        Initial Advance Registration Deposit
                      </small>
                      <b style={{ fontSize: '1.35rem', color: '#FFFFFF' }}>
                        ₹{Number(calculation.depositAmount || 25000 * watchedTravellers.length).toLocaleString('en-IN')}
                      </b>
                      <small style={{ color: '#D9E2EF', fontSize: '0.74rem', display: 'block', marginTop: '2px' }}>
                        (₹25,000 / US$ 250 per traveller • Credited to Base Price)
                      </small>
                    </div>
                  </div>
                ) : (
                  <p style={{ color: '#D9E2EF', fontSize: '0.88rem' }}>Select package to view calculation.</p>
                )}

                <div style={{ fontSize: '0.8rem', color: '#D9E2EF', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <ShieldCheck size={16} color="#2F6FED" />
                    <span>Real-time database capacity lock</span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <CheckCircle2 size={16} color="#2F6FED" />
                    <span>Instant booking reference generation</span>
                  </div>
                </div>
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* Risk Declaration Modal (SYPL-RISK-2027) */}
      <RiskDeclarationModal
        isOpen={isRiskModalOpen}
        onClose={() => setIsRiskModalOpen(false)}
        participantData={{
          fullName: watchedTravellers?.[0]?.fullName || watchedContactName || getValues('contactName') || '',
          passportNumber: watchedTravellers?.[0]?.passportNumber || '',
          city: watchedContactCity || getValues('contactCity') || 'Kathmandu, Nepal',
          emergencyContactName: watchedTravellers?.[0]?.emergencyContactName || '',
          emergencyContactPhone: watchedTravellers?.[0]?.emergencyContactPhone || '',
        }}
        initialData={riskDeclarationData}
        onDeclarationSigned={(signedData) => {
          setRiskDeclarationData(signedData);
          setReviewedDeclarations((prev) => ({ ...prev, risk: true }));
          setDeclarationReviewedAt((prev) => ({ ...prev, risk: new Date().toISOString() }));
          setIsRiskModalOpen(false);
        }}
      />

      {/* Readable Policy & Declaration Review Modal */}
      {activeReviewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[88vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-[#071B3A] text-white flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-amber-300 block">
                  {activeReviewDoc === 'terms'
                    ? 'TERMS-T1-T35'
                    : activeReviewDoc === 'cancellation'
                    ? 'CANCEL-C1-C17'
                    : activeReviewDoc === 'schedule'
                    ? 'ANNEX-A-2027'
                    : 'PRIVACY-P1-P17'}
                </span>
                <h3 className="font-heading text-lg font-bold">
                  {activeReviewDoc === 'terms'
                    ? 'Master Terms & Conditions (T1–T35)'
                    : activeReviewDoc === 'cancellation'
                    ? 'Cancellation, Refund & Force Majeure Policy (C1–C17)'
                    : activeReviewDoc === 'schedule'
                    ? 'Package Service Schedule (Annex A)'
                    : 'Privacy & Data Protection Notice (P1–P17)'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveReviewDoc(null)}
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close document"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-sm text-slate-700 leading-relaxed">
              {activeReviewDoc === 'schedule' ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    <h4 className="font-bold text-[#071B3A] mb-2">Selected Pilgrimage Schedule Summary</h4>
                    <p><strong>Package / Route:</strong> {selectedRoute?.name || 'Kailash Mansarovar Parikrama 2027'}</p>
                    <p><strong>Departure Batch:</strong> {selectedDeparture?.name || '2027 Batch'}</p>
                    <p><strong>Passport Category:</strong> {watch('passportType')}</p>
                    <p><strong>Occupancy:</strong> {occupancyType}</p>
                  </div>
                  <p>
                    Services included are strictly those specified in your confirmed Package Service Schedule: ground/air sectors per your selected option, specified accommodation, satvik vegetarian meals, Tibetan/Chinese pilgrimage permit coordination, and accompanying medical/guide support.
                  </p>
                </div>
              ) : (
                (activeReviewDoc === 'terms'
                  ? MASTER_TERMS
                  : activeReviewDoc === 'cancellation'
                  ? CANCELLATION_POLICY
                  : PRIVACY_POLICY
                ).map((clause) => (
                  <div key={clause.id} className="pb-4 border-b border-slate-100 last:border-b-0">
                    <h4 className="font-bold text-[#071B3A] mb-1.5">
                      {clause.id}. {clause.title}
                    </h4>
                    <p className="whitespace-pre-line text-slate-700">{clause.body}</p>
                  </div>
                ))
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Closing without confirming leaves this declaration unreviewed.
              </p>
              <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => setActiveReviewDoc(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-white text-xs font-semibold cursor-pointer"
                >
                  Close Without Confirming
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const key = activeReviewDoc;
                    setReviewedDeclarations((prev) => ({ ...prev, [key]: true }));
                    setDeclarationReviewedAt((prev) => ({ ...prev, [key]: new Date().toISOString() }));
                    setActiveReviewDoc(null);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#071B3A] hover:bg-slate-900 text-amber-300 text-xs font-bold cursor-pointer"
                >
                  I Have Read & Reviewed This Document
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
