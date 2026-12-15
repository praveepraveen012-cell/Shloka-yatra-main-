import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, X, AlertTriangle, ShieldCheck, ArrowRight, Info, Compass } from 'lucide-react';
import { ALL_PACKAGES } from '../data/packagesData';

export default function InclusionsPage() {
  const [searchParams] = useSearchParams();
  const pkgParam = searchParams.get('package');
  const [activePkgId, setActivePkgId] = useState('kailash-mansarovar-2027');

  useEffect(() => {
    window.scrollTo(0, 0);
    if (pkgParam) {
      if (pkgParam.includes('dwaraka') || pkgParam.includes('somnath')) {
        setActivePkgId('dwaraka-somnath-2027');
      } else if (pkgParam.includes('kamakhya') || pkgParam.includes('arunachal')) {
        setActivePkgId('kamakhya-arunachal-2027');
      } else {
        setActivePkgId('kailash-mansarovar-2027');
      }
    }
  }, [pkgParam]);

  const activePackage = ALL_PACKAGES.find((p) => p.id === activePkgId) || ALL_PACKAGES[0];

  return (
    <div className="bg-[#F5F8FC] min-h-screen w-full max-w-full overflow-x-hidden">
      {/* Header */}
      <section className="bg-[#041329] text-white pt-28 pb-10 sm:pt-36 sm:pb-16 relative">
        <div className="wrap px-4 sm:px-6">
          <span className="inline-block px-3 py-1 sm:px-4 sm:py-1.5 rounded-full bg-[#102C52] text-[#D9E2EF] border border-[#2F6FED] text-xs sm:text-sm font-semibold uppercase tracking-wider mb-4">
            Transparent Brochure Inclusions
          </span>
          <h1 className="text-2xl sm:text-4xl md:text-5xl font-heading font-bold text-white mb-4 leading-tight">
            Inclusions & Exclusions
          </h1>
          <p className="lead text-[#D9E2EF] max-w-3xl text-sm sm:text-base md:text-lg leading-relaxed">
            We believe in complete transparency. Review the official brochure breakdown of what is covered under your Yatra fee and what personal expenditures remain separate for each package.
          </p>

          {/* Package Switcher Tabs */}
          <div className="flex flex-wrap gap-2.5 mt-8">
            {ALL_PACKAGES.map((pkg) => {
              const isSelected = activePkgId === pkg.id;
              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => setActivePkgId(pkg.id)}
                  className={`px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 ${
                    isSelected
                      ? 'bg-[#D9A441] text-[#101D35] shadow-lg scale-105'
                      : 'bg-white/10 text-white hover:bg-white/20 border border-white/20'
                  }`}
                >
                  <Compass size={16} />
                  <span>{pkg.shortTitle}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Side-by-Side Breakdown */}
      <section className="py-8 sm:py-12 bg-[#F5F8FC]">
        <div className="wrap px-4 sm:px-6">
          <div className="mb-8 p-4 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs uppercase font-bold text-[#2F6FED] tracking-wider block">
                Viewing Official Inclusions For:
              </span>
              <h3 className="font-heading font-bold text-lg text-[#071B3A]">
                {activePackage.title}
              </h3>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-blue-50 text-[#2F6FED] border border-blue-200">
              {activePackage.dates || activePackage.duration}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 mb-10 sm:mb-12">
            {/* Inclusions Card */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 md:p-10 shadow-sm border border-[#D9E2EF] border-t-4 border-t-[#2F6FED]">
              <div className="flex items-center gap-3 sm:gap-4 mb-6">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#2F6FED]/15 flex items-center justify-center shrink-0">
                  <Check size={22} className="text-[#2F6FED]" />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl md:text-2xl font-heading font-bold text-[#071B3A]">
                    What the Yatra Cost Includes
                  </h2>
                  <small className="text-xs sm:text-sm text-[#3B4E68]">Official brochure inclusions</small>
                </div>
              </div>

              <ul className="flex flex-col gap-3.5 text-xs sm:text-sm text-[#102C52] font-body">
                {activePackage.inclusions?.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <Check size={18} className="text-[#2F6FED] shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Exclusions Card */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 md:p-10 shadow-sm border border-[#D9E2EF] border-t-4 border-t-red-600">
              <div className="flex items-center gap-3 sm:gap-4 mb-6">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                  <X size={22} className="text-red-600" />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl md:text-2xl font-heading font-bold text-[#071B3A]">
                    What the Yatra Cost Does Not Include
                  </h2>
                  <small className="text-xs sm:text-sm text-[#3B4E68]">Payable separately or personal responsibility</small>
                </div>
              </div>

              <ul className="flex flex-col gap-3.5 text-xs sm:text-sm text-[#102C52] font-body">
                {activePackage.exclusions?.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <X size={18} className="text-red-600 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Permit / Participation Notes */}
          {activePackage.permitNotes && activePackage.permitNotes.length > 0 && (
            <div className="bg-[#071B3A] rounded-2xl p-6 sm:p-8 md:p-10 text-white border border-[#102C52] mb-10">
              <div className="flex items-center gap-3 mb-4 sm:mb-6">
                <ShieldCheck size={24} className="text-[#D9A441] shrink-0" />
                <h3 className="text-lg sm:text-xl md:text-2xl font-heading font-bold text-white">
                  Permit & Documentation Guidelines
                </h3>
              </div>
              <ul className="space-y-3 text-xs sm:text-sm text-[#D9E2EF] leading-relaxed">
                {activePackage.permitNotes.map((note, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="text-[#D9A441] font-bold mt-0.5">•</span>
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="text-center">
            <Link
              to={`/book?package=${activePackage.id}`}
              className="inline-flex items-center gap-2.5 px-8 py-3.5 rounded-full bg-[#2F6FED] hover:bg-blue-600 text-white font-bold text-sm sm:text-base shadow-lg transition-colors cursor-pointer"
            >
              <span>Ready to Book? Proceed to {activePackage.shortTitle} Registration</span>
              <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
