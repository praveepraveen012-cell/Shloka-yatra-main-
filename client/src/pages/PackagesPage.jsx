import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Check,
  Info,
  Plane,
  Bus,
  ArrowRight,
  ShieldCheck,
  Calendar,
  Clock,
  MapPin,
  Building,
  Car,
  FileText,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Sparkles,
  X,
  Users,
} from 'lucide-react';
import { api } from '../services/api';
import { ALL_PACKAGES } from '../data/packagesData';
import assetUrl from '../utils/assets';

export default function PackagesPage({ divisionMode = 'ALL' }) {
  const [searchParams] = useSearchParams();
  const [selectedCategory, setSelectedCategory] = useState(
    divisionMode === 'KAILASH' ? 'kailash' : divisionMode === 'NEW_YATRAS' ? 'NEW_YATRAS_ALL' : 'ALL'
  ); // 'ALL' | 'NEW_YATRAS_ALL' | 'kailash' | 'dwaraka-somnath' | 'kamakhya-arunachal'
  const [passportType, setPassportType] = useState('INDIAN'); // 'INDIAN' | 'FOREIGN'
  const [expandedItinerary, setExpandedItinerary] = useState({});
  const [packages, setPackages] = useState(ALL_PACKAGES);
  const [detailModalPkg, setDetailModalPkg] = useState(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (divisionMode === 'KAILASH') {
      setSelectedCategory('kailash');
    } else if (divisionMode === 'NEW_YATRAS') {
      const catParam = searchParams.get('category') || searchParams.get('pkg');
      if (catParam && catParam.includes('dwaraka')) setSelectedCategory('dwaraka-somnath');
      else if (catParam && catParam.includes('kamakhya')) setSelectedCategory('kamakhya-arunachal');
      else setSelectedCategory('NEW_YATRAS_ALL');
    } else {
      const catParam = searchParams.get('category') || searchParams.get('pkg');
      if (catParam) {
        if (catParam.includes('dwaraka')) setSelectedCategory('dwaraka-somnath');
        else if (catParam.includes('kamakhya')) setSelectedCategory('kamakhya-arunachal');
        else if (catParam.includes('kailash')) setSelectedCategory('kailash');
      } else {
        setSelectedCategory('ALL');
      }
    }

    api.getPackages().then((res) => {
      if (res && Array.isArray(res.packages) && res.packages.length > 0) {
        setPackages(
          ALL_PACKAGES.map((localPkg) => {
            const dbPkg = res.packages.find((d) => d.packageId === localPkg.packageId);
            if (!dbPkg) return localPkg;
            return {
              ...localPkg,
              dbId: dbPkg.id,
              division: dbPkg.division || localPkg.division,
              dbDepartures: dbPkg.departures || [],
              dbRoutes: dbPkg.routes || [],
              inclusions: localPkg.inclusions?.length ? localPkg.inclusions : dbPkg.inclusions || [],
              exclusions: localPkg.exclusions?.length ? localPkg.exclusions : dbPkg.exclusions || [],
              dayItinerary: localPkg.dayItinerary?.length ? localPkg.dayItinerary : dbPkg.dayItinerary || [],
            };
          })
        );
      }
    }).catch(() => {});
  }, [searchParams, divisionMode]);

  const toggleItinerary = (pkgId) => {
    setExpandedItinerary((prev) => ({
      ...prev,
      [pkgId]: !prev[pkgId],
    }));
  };

  const kailashPkg = packages.find((p) => p.packageId === 'kailash-mansarovar-2027') || ALL_PACKAGES[0];
  const dwarakaPkg = packages.find((p) => p.packageId === 'dwaraka-somnath-2027') || ALL_PACKAGES[1];
  const kamakhyaPkg = packages.find((p) => p.packageId === 'kamakhya-arunachal-2027') || ALL_PACKAGES[2];

  return (
    <div className="bg-[#F5F8FC] min-h-screen">
      {/* Editorial Page Header */}
      <section className="bg-[#041329] text-white pt-36 pb-20 px-[20px] relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(47,111,237,0.15),transparent_50%)] pointer-events-none" />
        <div className="w-full relative z-10">
          <span className="inline-block px-4 py-1.5 rounded-full bg-[#102C52] text-[#D9A441] border border-[#2F6FED]/40 text-xs font-bold uppercase tracking-wider mb-4">
            {divisionMode === 'KAILASH'
              ? 'Kailash Mansarovar Division 2027'
              : divisionMode === 'NEW_YATRAS'
              ? 'New Yatras & Sacred Circuits'
              : 'Official 2027 Spiritual Journeys'}
          </span>
          <h1 className="font-heading text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-white mb-4">
            {divisionMode === 'KAILASH'
              ? 'Kailash Yatra Packages 2027'
              : divisionMode === 'NEW_YATRAS'
              ? 'New Yatras & Pilgrimage Packages'
              : 'Sacred Pilgrimage Packages & Pricing'}
          </h1>
          <p className="text-slate-300 text-sm sm:text-base md:text-lg max-w-3xl leading-relaxed">
            {divisionMode === 'KAILASH'
              ? 'Explore our Kailash Mansarovar Parikrama Yatra 2027 travel options, transparent pricing, inclusions, and confirmed 2027 batch schedules.'
              : divisionMode === 'NEW_YATRAS'
              ? 'Discover our curated spiritual journeys beyond Kailash — Dwarakadhish & Somnath Yatra and Kamakhya & Arunachal — with authentic itineraries and transparent pricing.'
              : 'Authentic pilgrimage itineraries, transparent pricing, and comprehensive logistical arrangements sourced directly from our verified 2027 brochures. Choose your sacred journey below.'}
          </p>

          {/* Package Filter Pills */}
          {divisionMode === 'ALL' && (
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 mt-8">
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                className={`px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  selectedCategory === 'ALL'
                    ? 'bg-[#D9A441] text-[#071B3A] shadow-md shadow-[#D9A441]/20'
                    : 'bg-white/10 text-slate-300 hover:bg-white/15 hover:text-white'
                }`}
              >
                All Packages (3)
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('kailash')}
                className={`px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  selectedCategory === 'kailash'
                    ? 'bg-[#D9A441] text-[#071B3A] shadow-md shadow-[#D9A441]/20'
                    : 'bg-white/10 text-slate-300 hover:bg-white/15 hover:text-white'
                }`}
              >
                🏔 Kailash Mansarovar (15–16 Days)
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('dwaraka-somnath')}
                className={`px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  selectedCategory === 'dwaraka-somnath'
                    ? 'bg-[#D9A441] text-[#071B3A] shadow-md shadow-[#D9A441]/20'
                    : 'bg-white/10 text-slate-300 hover:bg-white/15 hover:text-white'
                }`}
              >
                🛕 Dwaraka & Somnath (6 Days)
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('kamakhya-arunachal')}
                className={`px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  selectedCategory === 'kamakhya-arunachal'
                    ? 'bg-[#D9A441] text-[#071B3A] shadow-md shadow-[#D9A441]/20'
                    : 'bg-white/10 text-slate-300 hover:bg-white/15 hover:text-white'
                }`}
              >
                🚩 Kamakhya & Arunachal (9 Days)
              </button>
            </div>
          )}

          {divisionMode === 'NEW_YATRAS' && (
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 mt-8">
              <button
                type="button"
                onClick={() => setSelectedCategory('NEW_YATRAS_ALL')}
                className={`px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  selectedCategory === 'NEW_YATRAS_ALL'
                    ? 'bg-[#D9A441] text-[#071B3A] shadow-md shadow-[#D9A441]/20'
                    : 'bg-white/10 text-slate-300 hover:bg-white/15 hover:text-white'
                }`}
              >
                All New Yatras (2)
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('dwaraka-somnath')}
                className={`px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  selectedCategory === 'dwaraka-somnath'
                    ? 'bg-[#D9A441] text-[#071B3A] shadow-md shadow-[#D9A441]/20'
                    : 'bg-white/10 text-slate-300 hover:bg-white/15 hover:text-white'
                }`}
              >
                Dwaraka & Somnath (6 Days)
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('kamakhya-arunachal')}
                className={`px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  selectedCategory === 'kamakhya-arunachal'
                    ? 'bg-[#D9A441] text-[#071B3A] shadow-md shadow-[#D9A441]/20'
                    : 'bg-white/10 text-slate-300 hover:bg-white/15 hover:text-white'
                }`}
              >
                Kamakhya & Arunachal (9 Days)
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Main Content Area */}
      <main className="w-full px-[20px] py-10 space-y-12">
        {/* ========================================================================= */}
        {/* 1. KAILASH MANSAROVAR PARIKRAMA YATRA 2027 */}
        {/* ========================================================================= */}
        {(selectedCategory === 'ALL' || selectedCategory === 'kailash') && (
          <section id="kailash-section" className="bg-white rounded-3xl border border-[#D9E2EF] p-6 sm:p-8 lg:p-10 shadow-sm relative overflow-hidden">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
              <div>
                <span className="inline-block px-3 py-1 rounded-md bg-blue-50 text-[#2F6FED] text-xs font-bold uppercase tracking-wider mb-2">
                  Flagship Himalayan Pilgrimage
                </span>
                <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#071B3A]">
                  Kailash Mansarovar Parikrama Yatra 2027
                </h2>
                <p className="text-slate-600 text-sm mt-1">
                  15 – 16 Days • 8 Confirmed Batches (May – August 2027) • 3 Distinct Travel Approaches
                </p>
              </div>

              {/* Passport Category Switcher for Kailash */}
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200 self-start md:self-auto">
                <button
                  type="button"
                  onClick={() => setPassportType('INDIAN')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    passportType === 'INDIAN' ? 'bg-[#071B3A] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  🇮🇳 Indian Passport (INR + 5% GST)
                </button>
                <button
                  type="button"
                  onClick={() => setPassportType('FOREIGN')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    passportType === 'FOREIGN' ? 'bg-[#071B3A] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  🌍 Foreign / NRI (with Supplements)
                </button>
              </div>
            </div>

            {/* Package Hero Visual & Overview */}
            <div className="my-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 h-56 sm:h-64 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src={assetUrl(kailashPkg.cardImage || kailashPkg.heroImage)}
                  alt={kailashPkg.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="lg:col-span-7 space-y-4">
                <p className="text-sm text-slate-700 leading-relaxed">
                  {kailashPkg.description}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-blue-50/60 border border-blue-100 text-xs">
                  <div className="flex items-start gap-2">
                    <Info size={16} className="text-[#2F6FED] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-[#071B3A] block">Registration Deposit</span>
                      <span className="text-slate-600">₹25,000 or USD 250 (non-refundable deposit).</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Calendar size={16} className="text-[#2F6FED] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-[#071B3A] block">Payment Schedule</span>
                      <span className="text-slate-600">50% to confirm; balance 50% in 30 days.</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <ShieldCheck size={16} className="text-[#2F6FED] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-[#071B3A] block">Transparent Inclusions</span>
                      <span className="text-slate-600">Tibet permit, China visa, pure veg meals & 52 km Parikrama.</span>
                    </div>
                  </div>
                </div>
                {kailashPkg.dbDepartures?.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#071B3A] flex items-center gap-1">
                      <Users size={14} className="text-[#2F6FED]" />
                      2027 Confirmed Batches:
                    </span>
                    {kailashPkg.dbDepartures.slice(0, 4).map((dep) => {
                      const rem = Math.max(0, (dep.totalCapacity || 0) - (dep.bookedSeats || 0));
                      return (
                        <span key={dep.id} className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-medium">
                          {dep.name} ({rem} seats left)
                        </span>
                      );
                    })}
                    {kailashPkg.dbDepartures.length > 4 && (
                      <Link to="/departures" className="text-[#2F6FED] font-bold hover:underline">
                        +{kailashPkg.dbDepartures.length - 4} more batches →
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* 3 Travel Options Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 my-8">
              {kailashPkg.travelOptions?.map((opt) => {
                const price = passportType === 'INDIAN' ? opt.indianPriceLabel : opt.foreignPriceLabel;
                const tax = passportType === 'INDIAN' ? opt.indianTaxNote : opt.foreignSupplementNote;
                return (
                  <div
                    key={opt.optionNumber}
                    className={`rounded-2xl p-6 flex flex-col justify-between transition-all border ${
                      opt.featured
                        ? 'bg-[#071B3A] text-white border-[#D9A441] shadow-xl relative'
                        : 'bg-white text-[#071B3A] border-slate-200 hover:border-slate-300 shadow-sm'
                    }`}
                  >
                    {opt.featured && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-[#D9A441] text-[#071B3A] text-[11px] font-bold uppercase tracking-wider">
                        Most Popular Route
                      </span>
                    )}

                    <div>
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider mb-2 text-[#2F6FED]">
                        {opt.optionNumber === 1 ? <Bus size={16} /> : <Plane size={16} />}
                        <span>{opt.travelMode}</span>
                      </div>

                      <h3 className={`font-heading text-lg font-bold mb-1 ${opt.featured ? 'text-white' : 'text-[#071B3A]'}`}>
                        {opt.name}
                      </h3>
                      <p className={`text-xs mb-4 ${opt.featured ? 'text-slate-300' : 'text-slate-500'}`}>
                        Duration: <b>{opt.duration}</b> • {opt.tagline}
                      </p>

                      <div className={`py-4 border-y my-4 ${opt.featured ? 'border-white/10' : 'border-slate-100'}`}>
                        <span className={`text-[11px] uppercase tracking-wider block ${opt.featured ? 'text-slate-400' : 'text-slate-500'}`}>
                          Price Per Person
                        </span>
                        <div className="text-2xl font-bold font-mono text-[#D9A441] mt-0.5">
                          {price}
                        </div>
                        <span className={`text-[11px] block mt-1 font-semibold ${opt.featured ? 'text-blue-300' : 'text-[#2F6FED]'}`}>
                          {tax}
                        </span>
                      </div>

                      <div className="space-y-2 mb-6">
                        <span className={`text-xs font-bold uppercase tracking-wider block ${opt.featured ? 'text-slate-300' : 'text-slate-600'}`}>
                          Key Highlights:
                        </span>
                        <ul className="space-y-1.5 text-xs">
                          {opt.highlights?.map((h, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <Check size={14} className="text-[#D9A441] shrink-0 mt-0.5" />
                              <span className={opt.featured ? 'text-slate-200' : 'text-slate-700'}>{h}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-white/10 flex flex-col gap-2">
                      <Link
                        to={`/book?package=kailash-mansarovar-2027&route=${opt.code}&passport=${passportType}`}
                        className={`w-full py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider text-center transition-all ${
                          opt.featured
                            ? 'bg-[#D9A441] text-[#071B3A] hover:bg-[#c99532]'
                            : 'bg-[#071B3A] text-white hover:bg-[#102C52]'
                        }`}
                      >
                        Book Now
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          setDetailModalPkg({
                            title: opt.name,
                            subtitle: `${opt.duration} • ${opt.travelMode}`,
                            priceLabel: `${price} (${tax})`,
                            description: kailashPkg.description,
                            highlights: opt.highlights || [],
                            inclusions: kailashPkg.inclusions || [],
                            exclusions: kailashPkg.exclusions || [],
                            departures: kailashPkg.dbDepartures || [],
                            bookUrl: `/book?package=kailash-mansarovar-2027&route=${opt.code}&passport=${passportType}`,
                          })
                        }
                        className={`w-full py-2 rounded-xl font-bold text-xs uppercase tracking-wider text-center transition-all border cursor-pointer ${
                          opt.featured
                            ? 'border-white/25 text-white hover:bg-white/10'
                            : 'border-slate-300 text-[#071B3A] hover:bg-slate-100'
                        }`}
                      >
                        View Details
                      </button>
                      <Link
                        to="/departures"
                        className={`text-[11px] text-center font-semibold hover:underline ${
                          opt.featured ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        View 8 Departure Batches →
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Inclusions & Cancellation Policy Collapsible */}
            <div className="mt-6 pt-6 border-t border-slate-200">
              <button
                type="button"
                onClick={() => toggleItinerary('kailash')}
                className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold text-xs uppercase tracking-wider transition-all"
              >
                <span>Inspect Official Inclusions, Exclusions & Cancellation Policy</span>
                {expandedItinerary['kailash'] ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>

              {expandedItinerary['kailash'] && (
                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-6 p-4 rounded-xl bg-slate-50 text-xs">
                  <div>
                    <h4 className="font-bold text-[#071B3A] uppercase tracking-wider mb-2">Inclusions:</h4>
                    <ul className="space-y-1.5 text-slate-600">
                      {kailashPkg.inclusions?.map((inc, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <Check size={13} className="text-emerald-600 shrink-0 mt-0.5" />
                          <span>{inc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-bold text-[#071B3A] uppercase tracking-wider mb-2">Exclusions & Cancellation:</h4>
                    <ul className="space-y-1 text-slate-600 mb-4">
                      {kailashPkg.exclusions?.slice(0, 6).map((exc, i) => (
                        <li key={i} className="flex items-start gap-1.5 text-[11px]">
                          <span className="text-red-500 font-bold">•</span>
                          <span>{exc}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                      <b>Cancellation Notice:</b> 25% refund before 75 days, 50% refund before 60 days, no refund before 30 days or no-show. Online refunds processed in up to 4 weeks. (Thresholds flagged for client confirmation).
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* ========================================================================= */}
        {/* 2. DWARAKADHISH & SOMNATH YATRA (NEW PACKAGE) */}
        {/* ========================================================================= */}
        {(selectedCategory === 'ALL' || selectedCategory === 'NEW_YATRAS_ALL' || selectedCategory === 'dwaraka-somnath') && (
          <section id="dwaraka-section" className="bg-white rounded-3xl border border-[#D9E2EF] p-6 sm:p-8 lg:p-10 shadow-sm relative overflow-hidden">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
              <div>
                <span className="inline-block px-3 py-1 rounded-md bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold uppercase tracking-wider mb-2">
                  New Package 2027 • Coastal Gujarat
                </span>
                <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#071B3A]">
                  Dwarakadhish & Somnath Yatra
                </h2>
                <p className="text-slate-600 text-sm mt-1">
                  10 January 2027 – 15 January 2027 • 6 Days / 5 Nights • Double Sharing
                </p>
              </div>

              <div className="text-left md:text-right">
                <span className="text-xs text-slate-500 uppercase tracking-wider block">Price Per Person</span>
                <span className="text-3xl font-bold font-mono text-[#D9A441]">₹66,000</span>
                <span className="text-xs text-slate-500 block">Double sharing (Tax pending client confirmation)</span>
              </div>
            </div>

            {/* Visual & Overview */}
            <div className="my-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 h-56 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src={assetUrl(dwarakaPkg.cardImage || dwarakaPkg.heroImage)}
                  alt={dwarakaPkg.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="lg:col-span-7 space-y-4">
                <p className="text-sm text-slate-700 leading-relaxed">
                  {dwarakaPkg.description}
                </p>
                {dwarakaPkg.dbDepartures?.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#071B3A] flex items-center gap-1">
                      <Users size={14} className="text-[#2F6FED]" />
                      Departure Batch:
                    </span>
                    {dwarakaPkg.dbDepartures.map((dep) => {
                      const rem = Math.max(0, (dep.totalCapacity || 0) - (dep.bookedSeats || 0));
                      return (
                        <span key={dep.id} className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
                          {dep.name} • {rem} / {dep.totalCapacity} seats available
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Visual & Overview */}
            <div className="my-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 h-56 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src={assetUrl(kamakhyaPkg.cardImage || kamakhyaPkg.heroImage)}
                  alt={kamakhyaPkg.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="lg:col-span-7 space-y-4">
                <p className="text-sm text-slate-700 leading-relaxed">
                  {kamakhyaPkg.description}
                </p>
                {kamakhyaPkg.dbDepartures?.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#071B3A] flex items-center gap-1">
                      <Users size={14} className="text-emerald-700" />
                      Departure Batch:
                    </span>
                    {kamakhyaPkg.dbDepartures.map((dep) => {
                      const rem = Math.max(0, (dep.totalCapacity || 0) - (dep.bookedSeats || 0));
                      return (
                        <span key={dep.id} className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold">
                          {dep.name} • {rem} / {dep.totalCapacity} seats available
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Quick Highlights Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-6">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] text-slate-500 uppercase font-semibold block">Travel Dates</span>
                <span className="text-xs sm:text-sm font-bold text-[#071B3A]">10 – 15 Jan 2027</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] text-slate-500 uppercase font-semibold block">Vehicle Transport</span>
                <span className="text-xs sm:text-sm font-bold text-[#071B3A]">Force Urbania (Captain Seats)</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] text-slate-500 uppercase font-semibold block">Hotels Included</span>
                <span className="text-xs sm:text-sm font-bold text-[#071B3A]">4-Star Rated (5 Nights)</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] text-slate-500 uppercase font-semibold block">Sightseeing & Puja</span>
                <span className="text-xs sm:text-sm font-bold text-[#071B3A]">Dwarkadhish & Somnath Aarti</span>
              </div>
            </div>

            {/* 4-Star Accommodation Details */}
            <div className="my-6 p-4 sm:p-5 rounded-2xl bg-[#071B3A] text-white">
              <h3 className="text-xs uppercase tracking-wider font-bold text-[#D9A441] mb-3 flex items-center gap-2">
                <Building size={16} />
                <span>Confirmed 4-Star Hotel Accommodation</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-slate-400 block text-[11px]">10th – 12th Jan (2 Nights)</span>
                  <span className="font-bold text-white text-sm block mt-0.5">Dwarka Pride Elite</span>
                  <span className="text-slate-300 text-[11px]">Near Gomti Ghat • 4-Star</span>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-slate-400 block text-[11px]">12th – 14th Jan (2 Nights)</span>
                  <span className="font-bold text-white text-sm block mt-0.5">Somnath Lords Inn</span>
                  <span className="text-slate-300 text-[11px]">Somnath • 4-Star</span>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-slate-400 block text-[11px]">14th – 15th Jan (1 Night)</span>
                  <span className="font-bold text-white text-sm block mt-0.5">Jamnagar Lemon Tree</span>
                  <span className="text-slate-300 text-[11px]">Jamnagar • 4-Star</span>
                </div>
              </div>
            </div>

            {/* Day-by-Day Itinerary Preview */}
            <div className="space-y-3 my-6">
              <h3 className="font-bold text-[#071B3A] text-sm uppercase tracking-wider">
                6-Day Sacred Itinerary
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {dwarakaPkg.dayItinerary?.map((item) => (
                  <div key={item.day} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-[#2F6FED]">Day {item.day}</span>
                      <span className="text-[11px] text-slate-500 font-medium">{item.date}</span>
                    </div>
                    <span className="font-semibold text-[#071B3A] block mb-1">{item.title}</span>
                    <p className="text-slate-600 text-[11px] leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Inclusions & Booking CTA */}
            <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="text-xs text-slate-600">
                <span className="font-bold text-[#071B3A] block mb-1">Package Inclusions:</span>
                <span>5 nights 4-star stay, daily breakfast & dinner, private Force Urbania, guide for 6 days, Somnath Sound & Light tickets, and Bet Dwarka visit.</span>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setDetailModalPkg({
                      title: dwarakaPkg.title,
                      subtitle: `${dwarakaPkg.dates} • ${dwarakaPkg.duration}`,
                      priceLabel: `${dwarakaPkg.startingPriceLabel} (${dwarakaPkg.taxNote || 'Tax pending client confirmation'})`,
                      description: dwarakaPkg.description,
                      highlights: dwarakaPkg.highlights || [],
                      inclusions: dwarakaPkg.inclusions || [],
                      exclusions: dwarakaPkg.exclusions || [],
                      departures: dwarakaPkg.dbDepartures || [],
                      bookUrl: '/book?package=dwaraka-somnath-2027&route=dwaraka-somnath',
                    })
                  }
                  className="px-5 py-3 rounded-xl border border-slate-300 text-[#071B3A] hover:bg-slate-100 font-bold text-xs uppercase tracking-wider transition-all cursor-pointer"
                >
                  View Details
                </button>
                <Link
                  to="/book?package=dwaraka-somnath-2027&route=dwaraka-somnath"
                  className="px-6 py-3 rounded-xl bg-[#D9A441] text-[#071B3A] font-bold text-xs uppercase tracking-wider hover:bg-[#c99532] transition-all text-center shadow-md shadow-[#D9A441]/20"
                >
                  Book Now →
                </Link>
              </div>
            </div>
          </section>
        )}

        {/* ========================================================================= */}
        {/* 3. KAMAKHYA & ARUNACHAL (NEW PACKAGE) */}
        {/* ========================================================================= */}
        {(selectedCategory === 'ALL' || selectedCategory === 'NEW_YATRAS_ALL' || selectedCategory === 'kamakhya-arunachal') && (
          <section id="kamakhya-section" className="bg-white rounded-3xl border border-[#D9E2EF] p-6 sm:p-8 lg:p-10 shadow-sm relative overflow-hidden">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
              <div>
                <span className="inline-block px-3 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold uppercase tracking-wider mb-2">
                  New Package 2027 • Sacred Northeast & Frontier
                </span>
                <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#071B3A]">
                  Kamakhya & Arunachal
                </h2>
                <p className="text-slate-600 text-sm mt-1">
                  20 February 2027 – 28 February 2027 • 9 Days • Guwahati, Tawang & Bumla Pass (15,200 ft)
                </p>
              </div>

              <div className="text-left md:text-right">
                <span className="text-xs text-slate-500 uppercase tracking-wider block">Occupancy Pricing</span>
                <div className="flex items-baseline gap-2 justify-start md:justify-end">
                  <span className="text-2xl font-bold font-mono text-[#D9A441]">₹86,000</span>
                  <span className="text-xs text-slate-500">Twin</span>
                  <span className="text-slate-300">|</span>
                  <span className="text-2xl font-bold font-mono text-[#071B3A]">₹1,40,000</span>
                  <span className="text-xs text-slate-500">Single</span>
                </div>
                <span className="text-xs text-slate-500 block">Per person (Tax pending client confirmation)</span>
              </div>
            </div>

            {/* Visual & Overview */}
            <div className="my-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 h-56 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src={assetUrl(dwarakaPkg.cardImage || dwarakaPkg.heroImage)}
                  alt={dwarakaPkg.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="lg:col-span-7 space-y-4">
                <p className="text-sm text-slate-700 leading-relaxed">
                  {dwarakaPkg.description}
                </p>
                {dwarakaPkg.dbDepartures?.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#071B3A] flex items-center gap-1">
                      <Users size={14} className="text-[#2F6FED]" />
                      Departure Batch:
                    </span>
                    {dwarakaPkg.dbDepartures.map((dep) => {
                      const rem = Math.max(0, (dep.totalCapacity || 0) - (dep.bookedSeats || 0));
                      return (
                        <span key={dep.id} className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
                          {dep.name} • {rem} / {dep.totalCapacity} seats available
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Visual & Overview */}
            <div className="my-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 h-56 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src={assetUrl(kamakhyaPkg.cardImage || kamakhyaPkg.heroImage)}
                  alt={kamakhyaPkg.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="lg:col-span-7 space-y-4">
                <p className="text-sm text-slate-700 leading-relaxed">
                  {kamakhyaPkg.description}
                </p>
                {kamakhyaPkg.dbDepartures?.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#071B3A] flex items-center gap-1">
                      <Users size={14} className="text-emerald-700" />
                      Departure Batch:
                    </span>
                    {kamakhyaPkg.dbDepartures.map((dep) => {
                      const rem = Math.max(0, (dep.totalCapacity || 0) - (dep.bookedSeats || 0));
                      return (
                        <span key={dep.id} className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold">
                          {dep.name} • {rem} / {dep.totalCapacity} seats available
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Quick Highlights Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-6">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] text-slate-500 uppercase font-semibold block">Travel Dates</span>
                <span className="text-xs sm:text-sm font-bold text-[#071B3A]">20 – 28 Feb 2027</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] text-slate-500 uppercase font-semibold block">Indo-China Border</span>
                <span className="text-xs sm:text-sm font-bold text-[#071B3A]">Bumla Pass SUV Escort</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] text-slate-500 uppercase font-semibold block">Authentic Experience</span>
                <span className="text-xs sm:text-sm font-bold text-[#071B3A]">Chug Valley Farm-to-Table</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] text-slate-500 uppercase font-semibold block">Sacred Darshan</span>
                <span className="text-xs sm:text-sm font-bold text-[#071B3A]">Kamakhya & Tawang Monastery</span>
              </div>
            </div>

            {/* Accommodation List */}
            <div className="my-6 p-4 sm:p-5 rounded-2xl bg-[#071B3A] text-white">
              <h3 className="text-xs uppercase tracking-wider font-bold text-[#D9A441] mb-3 flex items-center gap-2">
                <Building size={16} />
                <span>Accommodation & Night Stays</span>
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-slate-400 block text-[11px]">Guwahati</span>
                  <span className="font-bold text-white text-sm block mt-0.5">Hotel Ratnamouli</span>
                  <span className="text-slate-300 text-[11px]">or Similar</span>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-slate-400 block text-[11px]">Tezpur</span>
                  <span className="font-bold text-white text-sm block mt-0.5">The Greenwood Hotel</span>
                  <span className="text-slate-300 text-[11px]">or Similar</span>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-slate-400 block text-[11px]">Dirang</span>
                  <span className="font-bold text-white text-sm block mt-0.5">Pemaling Lords Inn</span>
                  <span className="text-slate-300 text-[11px]">Dirang Valley</span>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-slate-400 block text-[11px]">Tawang</span>
                  <span className="font-bold text-white text-sm block mt-0.5">Hotel Yangzom</span>
                  <span className="text-slate-300 text-[11px]">Tawang</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-400 mt-3 italic">
                * Note: Day 7 overnight stay mentions Bhalukpong in brochure text while heading states Dirang. Flagged for client operational confirmation.
              </p>
            </div>

            {/* Day-by-Day Itinerary Preview */}
            <div className="space-y-3 my-6">
              <h3 className="font-bold text-[#071B3A] text-sm uppercase tracking-wider">
                9-Day Expedition Itinerary
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                {kamakhyaPkg.dayItinerary?.map((item) => (
                  <div key={item.day} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-emerald-700">Day {item.day}</span>
                      <span className="text-[11px] text-slate-500 font-medium">{item.date}</span>
                    </div>
                    <span className="font-semibold text-[#071B3A] block mb-1">{item.title}</span>
                    <p className="text-slate-600 text-[11px] leading-relaxed line-clamp-3">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Special Instructions & Permit Requirements Notice */}
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs my-6">
              <h4 className="font-bold uppercase tracking-wider mb-1 flex items-center gap-1.5">
                <AlertTriangle size={15} />
                <span>Special Permit Instructions:</span>
              </h4>
              <p className="leading-relaxed">
                Inner Line Permit (ILP) is mandatory for Indian tourists to enter Arunachal Pradesh (photo ID + 2 passport photos, 10 official working days processing). Foreign tourists require Protected Area Permit (PAP). Bumla Pass requires special permission from the Indian Army with maximum 6 persons per permitted local SUV.
              </p>
            </div>

            {/* Booking CTA */}
            <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="text-xs text-slate-600">
                <span className="font-bold text-[#071B3A] block mb-1">Inclusions:</span>
                <span>Accommodation, meal plan, local SUV to Bumla Pass, ILP permit, farm-to-table meal, and Chug Valley guide.</span>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setDetailModalPkg({
                      title: kamakhyaPkg.title,
                      subtitle: `${kamakhyaPkg.dates} • ${kamakhyaPkg.duration}`,
                      priceLabel: `${kamakhyaPkg.startingPriceLabel} (${kamakhyaPkg.taxNote || 'Tax pending client confirmation'})`,
                      description: kamakhyaPkg.description,
                      highlights: kamakhyaPkg.highlights || [],
                      inclusions: kamakhyaPkg.inclusions || [],
                      exclusions: kamakhyaPkg.exclusions || [],
                      departures: kamakhyaPkg.dbDepartures || [],
                      bookUrl: '/book?package=kamakhya-arunachal-2027&route=kamakhya-arunachal',
                    })
                  }
                  className="px-5 py-3 rounded-xl border border-slate-300 text-[#071B3A] hover:bg-slate-100 font-bold text-xs uppercase tracking-wider transition-all cursor-pointer"
                >
                  View Details
                </button>
                <Link
                  to="/book?package=kamakhya-arunachal-2027&route=kamakhya-arunachal"
                  className="px-6 py-3 rounded-xl bg-[#071B3A] text-white font-bold text-xs uppercase tracking-wider hover:bg-[#102C52] transition-all text-center shadow-md"
                >
                  Book Now →
                </Link>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Package Details Modal */}
      {detailModalPkg && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDetailModalPkg(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 sm:p-8 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <h3 className="font-heading text-xl sm:text-2xl font-bold text-[#071B3A]">
                  {detailModalPkg.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">{detailModalPkg.subtitle}</p>
                <p className="text-sm font-bold text-[#B8860B] mt-1">{detailModalPkg.priceLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailModalPkg(null)}
                aria-label="Close package details"
                className="p-2 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 py-5 text-xs sm:text-sm text-slate-700">
              {detailModalPkg.description && (
                <p className="leading-relaxed">{detailModalPkg.description}</p>
              )}

              {detailModalPkg.departures?.length > 0 && (
                <div>
                  <h4 className="font-bold text-[#071B3A] uppercase tracking-wider text-xs mb-2">
                    Available 2027 Departure Batches
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {detailModalPkg.departures.map((dep) => {
                      const rem = Math.max(0, (dep.totalCapacity || 0) - (dep.bookedSeats || 0));
                      return (
                        <div key={dep.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                          <span className="font-semibold text-[#071B3A]">{dep.name}</span>
                          <span className="text-emerald-700 font-bold">{rem} seats left</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {detailModalPkg.highlights?.length > 0 && (
                <div>
                  <h4 className="font-bold text-[#071B3A] uppercase tracking-wider text-xs mb-2">
                    Key Highlights
                  </h4>
                  <ul className="space-y-1.5">
                    {detailModalPkg.highlights.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check size={14} className="text-[#D9A441] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {detailModalPkg.inclusions?.length > 0 && (
                <div>
                  <h4 className="font-bold text-[#071B3A] uppercase tracking-wider text-xs mb-2">
                    Inclusions
                  </h4>
                  <ul className="space-y-1.5">
                    {detailModalPkg.inclusions.map((inc, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                        <span>{inc}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {detailModalPkg.exclusions?.length > 0 && (
                <div>
                  <h4 className="font-bold text-[#071B3A] uppercase tracking-wider text-xs mb-2">
                    Exclusions
                  </h4>
                  <ul className="space-y-1">
                    {detailModalPkg.exclusions.slice(0, 6).map((exc, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-slate-600">
                        <span className="text-red-500 font-bold">•</span>
                        <span>{exc}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDetailModalPkg(null)}
                className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs uppercase tracking-wider hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
              <Link
                to={detailModalPkg.bookUrl}
                onClick={() => setDetailModalPkg(null)}
                className="px-6 py-2.5 rounded-xl bg-[#D9A441] text-[#071B3A] font-bold text-xs uppercase tracking-wider hover:bg-[#c99532]"
              >
                Book Now →
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
