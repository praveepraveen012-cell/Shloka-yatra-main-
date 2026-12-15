import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  MapPin,
  Users,
  Check,
  Info,
  Phone,
  Mail,
  Sparkles,
  Building,
  Clock,
} from 'lucide-react';
import { api } from '../services/api';
import assetUrl from '../utils/assets';

export default function RetreatsPage() {
  const [retreats, setRetreats] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    window.scrollTo(0, 0);
    api
      .getPackages()
      .then((res) => {
        const list = (res?.packages || []).filter((p) => p.division === 'RETREATS');
        setRetreats(list);
      })
      .catch(() => {
        setRetreats([]);
      })
      .finally(() => setLoading(false));
  }, []);

  const primaryRetreat = retreats[0] || {
    packageId: 'ladakh-retreat-2027',
    title: 'Ladakh Retreat',
    destination: 'Ladakh',
    duration: 'To be announced',
    startingPriceInr: 0,
    heroImage: '/assets/shlloka-yatra/images/division_retreats.jpg',
    description:
      'Ladakh Retreat programme by Shloka Yatra. Dates, pricing, itinerary, accommodation, and inclusions are updated from the Retreats Admin Panel.',
    departures: [],
    dayItinerary: [],
    inclusions: [],
    exclusions: [],
    accommodation: [],
  };

  const hasPrice = Number(primaryRetreat.startingPriceInr) > 0;
  const hasItinerary = Array.isArray(primaryRetreat.dayItinerary) && primaryRetreat.dayItinerary.length > 0;
  const hasInclusions = Array.isArray(primaryRetreat.inclusions) && primaryRetreat.inclusions.length > 0;
  const hasExclusions = Array.isArray(primaryRetreat.exclusions) && primaryRetreat.exclusions.length > 0;
  const hasAccommodation = Array.isArray(primaryRetreat.accommodation) && primaryRetreat.accommodation.length > 0;
  const departures = primaryRetreat.departures || [];

  return (
    <div className="bg-[#F7F6F2] min-h-screen font-sans">
      {/* Editorial Header matching Shloka Yatra identity */}
      <section className="bg-[#041329] text-white pt-36 pb-20 px-[20px] relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(217,164,65,0.14),transparent_55%)] pointer-events-none" />
        <div className="w-full relative z-10">
          <span className="inline-block px-4 py-1.5 rounded-full bg-[#102C52] text-[#D9A441] border border-[#D9A441]/40 text-xs font-bold uppercase tracking-wider mb-4">
            Shloka Yatra Retreats Division
          </span>
          <h1 className="font-heading text-3xl sm:text-4xl md:text-5xl font-bold text-white mb-4">
            {primaryRetreat.title || 'Ladakh Retreat'}
          </h1>
          <p className="text-slate-300 text-sm sm:text-base md:text-lg max-w-3xl leading-relaxed">
            {primaryRetreat.description}
          </p>
        </div>
      </section>

      {/* Main Content */}
      <main className="w-full px-[20px] py-10 space-y-10">
        {loading ? (
          <div className="bg-white rounded-3xl border border-[#E2E5E9] p-12 text-center text-slate-600">
            Loading retreat details...
          </div>
        ) : (
          retreats.map((retreat) => {
            const retHasPrice = Number(retreat.startingPriceInr) > 0;
            const retDeps = retreat.departures || [];
            const retTotalCapacity = retDeps.reduce((sum, d) => sum + (d.totalCapacity || 0), 0);
            const retRemaining = retDeps.reduce(
              (sum, d) => sum + Math.max(0, (d.totalCapacity || 0) - (d.bookedSeats || 0)),
              0
            );
            const retRouteCode = retreat.routes?.[0]?.code || 'ladakh-retreat';

            return (
              <section
                key={retreat.id || retreat.packageId}
                className="bg-white rounded-3xl border border-[#D9E2EF] p-6 sm:p-8 lg:p-10 shadow-sm space-y-8"
              >
                {/* Header & CTA */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-slate-200">
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-amber-50 text-[#9A6F04] border border-amber-200 text-xs font-bold uppercase tracking-wider mb-2">
                      <Sparkles size={13} />
                      <span>Shloka Yatra Retreat • {retreat.destination || 'Ladakh'}</span>
                    </span>
                    <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#071B3A]">
                      {retreat.title}
                    </h2>
                    <p className="text-slate-600 text-sm mt-1">
                      Destination: <strong>{retreat.destination || 'Ladakh'}</strong> • Duration:{' '}
                      <strong>{retreat.duration || 'To be announced'}</strong>
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="text-left sm:text-right">
                      <span className="text-xs text-slate-500 uppercase tracking-wider block">
                        Retreat Contribution
                      </span>
                      <span className="text-2xl font-bold font-mono text-[#B8860B]">
                        {retHasPrice
                          ? `₹${Number(retreat.startingPriceInr).toLocaleString('en-IN')}`
                          : 'Pending Confirmation'}
                      </span>
                    </div>
                    <Link
                      to={`/book?package=${encodeURIComponent(retreat.packageId || 'ladakh-retreat-2027')}&route=${encodeURIComponent(retRouteCode)}`}
                      className="px-6 py-3.5 rounded-xl bg-[#D9A441] hover:bg-[#C89432] text-[#071B3A] font-bold text-sm uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-all shadow-md"
                    >
                      <span>Book This Retreat</span>
                      <ArrowRight size={16} />
                    </Link>
                  </div>
                </div>

                {/* Image + Overview Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-5 h-64 sm:h-72 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                    <img
                      src={assetUrl(retreat.heroImage || '/assets/shlloka-yatra/images/division_retreats.jpg')}
                      alt={retreat.title}
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                  <div className="lg:col-span-7 space-y-4">
                    <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                      {retreat.description}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                        <span className="text-[11px] text-slate-500 uppercase font-semibold flex items-center gap-1">
                          <MapPin size={12} className="text-[#B8860B]" />
                          Destination
                        </span>
                        <span className="text-sm font-bold text-[#071B3A] mt-0.5 block">
                          {retreat.destination || 'Ladakh'}
                        </span>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                        <span className="text-[11px] text-slate-500 uppercase font-semibold flex items-center gap-1">
                          <Clock size={12} className="text-[#B8860B]" />
                          Duration
                        </span>
                        <span className="text-sm font-bold text-[#071B3A] mt-0.5 block">
                          {retreat.duration || 'To be announced'}
                        </span>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                        <span className="text-[11px] text-slate-500 uppercase font-semibold flex items-center gap-1">
                          <Users size={12} className="text-[#B8860B]" />
                          Available Capacity
                        </span>
                        <span className="text-sm font-bold text-[#071B3A] mt-0.5 block">
                          {retDeps.length > 0
                            ? `${retRemaining} / ${retTotalCapacity} seats available`
                            : 'Pending schedule'}
                        </span>
                      </div>
                    </div>

                    {/* Schedules / Batches */}
                    {retDeps.length > 0 && (
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#071B3A] flex items-center gap-1.5">
                          <Calendar size={14} className="text-[#B8860B]" />
                          Retreat Schedules
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {retDeps.map((dep) => {
                            const rem = Math.max(0, (dep.totalCapacity || 0) - (dep.bookedSeats || 0));
                            return (
                              <span
                                key={dep.id}
                                className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#071B3A]"
                              >
                                {dep.name} • {rem} seats left
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Details Grid (Only renders confirmed sections, clearly marks pending sections) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-200">
                  <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200">
                    <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-[#071B3A] mb-3 flex items-center gap-2">
                      <Calendar size={15} className="text-[#B8860B]" />
                      <span>Itinerary & Programme Flow</span>
                    </h3>
                    {hasItinerary && retreat.dayItinerary?.length > 0 ? (
                      <ul className="space-y-2 text-xs sm:text-sm text-slate-700">
                        {retreat.dayItinerary.map((item, idx) => (
                          <li key={idx} className="p-2.5 rounded-lg bg-white border border-slate-200">
                            <strong className="text-[#071B3A]">Day {item.day || idx + 1}: {item.title}</strong>
                            {item.desc && <p className="text-slate-600 mt-0.5">{item.desc}</p>}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs sm:text-sm text-slate-600 flex items-start gap-2">
                        <Info size={16} className="text-[#B8860B] shrink-0 mt-0.5" />
                        <span>Day-by-day Ladakh Retreat itinerary is pending client confirmation and can be updated in the Retreats Admin Panel.</span>
                      </p>
                    )}
                  </div>

                  <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                    <div>
                      <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-[#071B3A] mb-2 flex items-center gap-2">
                        <Building size={15} className="text-[#B8860B]" />
                        <span>Accommodation, Inclusions & Booking Conditions</span>
                      </h3>
                      {hasInclusions && retreat.inclusions?.length > 0 ? (
                        <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700">
                          {retreat.inclusions.map((inc, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <Check size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                              <span>{inc}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs sm:text-sm text-slate-600">
                          Inclusions, accommodation details, and exclusions will be published here once confirmed in the Retreats Admin Panel.
                        </p>
                      )}
                    </div>

                    {hasAccommodation && retreat.accommodation?.length > 0 && (
                      <div className="pt-3 border-t border-slate-200 text-xs text-slate-700">
                        <strong className="block text-[#071B3A] mb-1">Accommodation:</strong>
                        <span>{retreat.accommodation.join(' • ')}</span>
                      </div>
                    )}

                    {hasExclusions && retreat.exclusions?.length > 0 && (
                      <div className="pt-3 border-t border-slate-200 text-xs text-slate-700">
                        <strong className="block text-[#071B3A] mb-1">Exclusions:</strong>
                        <span>{retreat.exclusions.join(' • ')}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Booking CTA & Support */}
                <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-5 text-xs sm:text-sm text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <Phone size={14} className="text-[#B8860B]" />
                      <span>Helpline: +91 6366852888</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Mail size={14} className="text-[#B8860B]" />
                      <span>volunteers@shlloka.com</span>
                    </span>
                  </div>
                  <Link
                    to={`/book?package=${encodeURIComponent(retreat.packageId || 'ladakh-retreat-2027')}&route=${encodeURIComponent(retRouteCode)}`}
                    className="px-6 py-3 rounded-xl bg-[#071B3A] hover:bg-[#102C52] text-white font-bold text-xs sm:text-sm uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>Book This Retreat</span>
                    <ArrowRight size={15} />
                  </Link>
                </div>
              </section>
            );
          })
        )}
      </main>
    </div>
  );
}
