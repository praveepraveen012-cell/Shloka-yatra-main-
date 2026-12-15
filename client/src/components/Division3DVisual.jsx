import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Lightweight, accessible 3D animated visuals for the three Homepage Yatra divisions.
 * Uses CSS 3D perspective transforms + layered SVG depth planes (no image assets, no WebGL failure modes).
 */
export default function Division3DVisual({ variant = 'kailash' }) {
  const prefersReducedMotion = useReducedMotion();

  if (variant === 'kailash') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none relative h-56 w-full overflow-hidden bg-gradient-to-b from-[#041329] via-[#0B2447] to-[#123360] flex items-center justify-center select-none"
        style={{ perspective: '900px' }}
      >
        {/* Ambient summit glow */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(217,164,65,0.28),transparent_60%)]" />

        {/* Subtle starlight points */}
        <div className="absolute top-6 left-10 w-1 h-1 rounded-full bg-[#F5E1A4]/70" />
        <div className="absolute top-10 right-14 w-1.5 h-1.5 rounded-full bg-[#D9A441]/60" />
        <div className="absolute top-16 left-1/4 w-1 h-1 rounded-full bg-white/50" />
        <div className="absolute top-8 left-2/3 w-1 h-1 rounded-full bg-white/40" />

        {/* 3D Mountain Composition */}
        <motion.div
          className="relative w-64 h-44 flex items-center justify-center"
          style={{ transformStyle: 'preserve-3d' }}
          animate={
            prefersReducedMotion
              ? undefined
              : {
                  rotateY: [-7, 7, -7],
                  rotateX: [4, -2, 4],
                  y: [0, -5, 0],
                }
          }
          transition={{
            duration: 9,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        >
          {/* Sacred Golden Halo Ring behind summit */}
          <motion.div
            className="absolute w-32 h-32 rounded-full border border-[#D9A441]/45 shadow-[0_0_28px_rgba(217,164,65,0.25)]"
            style={{ transform: 'translateZ(-18px) translateY(-14px)' }}
            animate={prefersReducedMotion ? undefined : { rotateZ: [0, 360] }}
            transition={{ duration: 36, repeat: Infinity, ease: 'linear' }}
          />

          {/* Distant Himalayan Ridge (Back Plane) */}
          <svg
            viewBox="0 0 260 150"
            className="absolute inset-0 w-full h-full drop-shadow-md"
            style={{ transform: 'translateZ(-12px)' }}
          >
            <polygon points="10,130 68,52 122,130" fill="#183A6B" opacity="0.85" />
            <polygon points="140,130 198,46 250,130" fill="#153563" opacity="0.85" />
          </svg>

          {/* Sacred Mount Kailash Central Peak (Mid-Front Plane) */}
          <svg
            viewBox="0 0 260 150"
            className="absolute inset-0 w-full h-full drop-shadow-[0_12px_20px_rgba(0,0,0,0.45)]"
            style={{ transform: 'translateZ(18px)' }}
          >
            <defs>
              <linearGradient id="kailashSunFace" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFF7E2" />
                <stop offset="55%" stopColor="#E6C67A" />
                <stop offset="100%" stopColor="#264C82" />
              </linearGradient>
              <linearGradient id="kailashShadowFace" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#CBD8EB" />
                <stop offset="40%" stopColor="#1E3F73" />
                <stop offset="100%" stopColor="#0A1E3D" />
              </linearGradient>
            </defs>
            {/* Left sunlit face */}
            <polygon points="56,132 130,20 130,132" fill="url(#kailashSunFace)" />
            {/* Right sculpted shadow face */}
            <polygon points="130,20 204,132 130,132" fill="url(#kailashShadowFace)" />
            {/* Snow cap highlight */}
            <polygon points="109,52 130,20 151,52 139,46 130,54 121,46" fill="#FFFFFF" opacity="0.92" />
          </svg>

          {/* Lake Manasarovar Reflection Plane (Front Plane) */}
          <div
            className="absolute bottom-2 w-56 h-7 rounded-full bg-gradient-to-r from-transparent via-[#D9A441]/30 to-transparent blur-[1px]"
            style={{ transform: 'translateZ(28px) rotateX(68deg)' }}
          />
        </motion.div>
      </div>
    );
  }

  if (variant === 'new-yatras') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none relative h-56 w-full overflow-hidden bg-gradient-to-b from-[#071B3A] via-[#0F2C59] to-[#173D75] flex items-center justify-center select-none"
        style={{ perspective: '900px' }}
      >
        {/* Warm golden radial backlight */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(217,164,65,0.24),transparent_62%)]" />

        {/* 3D Compass & Orbital Globe */}
        <motion.div
          className="relative w-44 h-44 flex items-center justify-center"
          style={{ transformStyle: 'preserve-3d' }}
          animate={
            prefersReducedMotion
              ? undefined
              : {
                  rotateY: [-10, 10, -10],
                  rotateX: [6, -4, 6],
                  y: [0, -4, 0],
                }
          }
          transition={{
            duration: 8.5,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        >
          {/* Outer 3D Meridian Ring */}
          <motion.div
            className="absolute w-40 h-40 rounded-full border-2 border-[#D9A441]/45"
            style={{ transform: 'translateZ(-10px) rotateX(62deg)' }}
            animate={prefersReducedMotion ? undefined : { rotateZ: [0, 360] }}
            transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
          />

          {/* Secondary Tilted Route Orbit */}
          <motion.div
            className="absolute w-36 h-36 rounded-full border border-dashed border-[#93C5FD]/55"
            style={{ transform: 'translateZ(8px) rotateY(58deg) rotateX(22deg)' }}
            animate={prefersReducedMotion ? undefined : { rotateZ: [360, 0] }}
            transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
          />

          {/* Central Globe Sphere */}
          <div
            className="relative w-24 h-24 rounded-full bg-gradient-to-br from-[#1E4B8F] via-[#0D2750] to-[#051329] border border-[#D9A441]/60 shadow-[0_0_30px_rgba(217,164,65,0.28)] flex items-center justify-center"
            style={{ transform: 'translateZ(18px)' }}
          >
            {/* 3D Compass Star */}
            <motion.svg
              viewBox="0 0 80 80"
              className="w-16 h-16 drop-shadow-[0_2px_8px_rgba(217,164,65,0.5)]"
              animate={prefersReducedMotion ? undefined : { rotate: [-12, 12, -12] }}
              transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
            >
              <circle cx="40" cy="40" r="30" fill="none" stroke="#D9A441" strokeWidth="1" strokeOpacity="0.45" />
              {/* North-South-East-West Compass Needle */}
              <polygon points="40,8 46,34 40,40 34,34" fill="#F5D076" />
              <polygon points="40,72 46,46 40,40 34,46" fill="#94A3B8" />
              <polygon points="72,40 46,46 40,40 46,34" fill="#D9A441" opacity="0.85" />
              <polygon points="8,40 34,46 40,40 34,34" fill="#CBD5E1" opacity="0.75" />
              <circle cx="40" cy="40" r="4" fill="#FFF7E2" />
            </motion.svg>
          </div>

          {/* Orbiting Sacred Destination Node */}
          <motion.div
            className="absolute w-36 h-36"
            style={{ transform: 'translateZ(26px)' }}
            animate={prefersReducedMotion ? undefined : { rotate: [0, 360] }}
            transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
          >
            <span className="absolute top-0 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[#F5D076] shadow-[0_0_10px_#D9A441]" />
            <span className="absolute bottom-2 right-4 w-2 h-2 rounded-full bg-[#93C5FD] shadow-[0_0_8px_#60A5FA]" />
          </motion.div>
        </motion.div>
      </div>
    );
  }

  // variant === 'retreats'
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative h-56 w-full overflow-hidden bg-gradient-to-b from-[#07182E] via-[#0F2A47] to-[#173B5E] flex items-center justify-center select-none"
      style={{ perspective: '900px' }}
    >
      {/* Calm ivory-gold aura */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgba(245,208,118,0.22),transparent_62%)]" />

      {/* 3D Floating Sacred Lotus */}
      <motion.div
        className="relative w-52 h-44 flex items-center justify-center"
        style={{ transformStyle: 'preserve-3d' }}
        animate={
          prefersReducedMotion
            ? undefined
            : {
                rotateY: [-6, 6, -6],
                rotateX: [5, -3, 5],
                y: [0, -6, 0],
              }
        }
        transition={{
          duration: 10,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      >
        {/* Concentric Serenity Ripples */}
        <motion.div
          className="absolute bottom-5 w-44 h-44 rounded-full border border-[#D9A441]/35"
          style={{ transform: 'translateZ(-14px) rotateX(72deg)' }}
          animate={prefersReducedMotion ? undefined : { scale: [0.92, 1.06, 0.92], opacity: [0.35, 0.7, 0.35] }}
          transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute bottom-5 w-32 h-32 rounded-full border border-[#F5E1A4]/45"
          style={{ transform: 'translateZ(-6px) rotateX(72deg)' }}
          animate={prefersReducedMotion ? undefined : { scale: [1.04, 0.94, 1.04], opacity: [0.55, 0.3, 0.55] }}
          transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Back Lotus Petals */}
        <svg
          viewBox="0 0 200 150"
          className="absolute inset-0 w-full h-full"
          style={{ transform: 'translateZ(-4px)' }}
        >
          <path d="M100 34 C82 58 76 88 100 108 C124 88 118 58 100 34 Z" fill="#D9A441" opacity="0.32" />
          <path d="M100 108 C72 98 48 80 42 54 C64 56 84 74 100 108 Z" fill="#C49234" opacity="0.4" />
          <path d="M100 108 C128 98 152 80 158 54 C136 56 116 74 100 108 Z" fill="#C49234" opacity="0.4" />
        </svg>

        {/* Mid & Front Lotus Petals */}
        <motion.svg
          viewBox="0 0 200 150"
          className="absolute inset-0 w-full h-full drop-shadow-[0_10px_18px_rgba(0,0,0,0.35)]"
          style={{ transform: 'translateZ(18px)' }}
          animate={prefersReducedMotion ? undefined : { scale: [0.98, 1.02, 0.98] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <defs>
            <linearGradient id="lotusGold" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFF7E2" />
              <stop offset="55%" stopColor="#F0C96D" />
              <stop offset="100%" stopColor="#B88228" />
            </linearGradient>
            <linearGradient id="lotusSide" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F5E1A4" />
              <stop offset="100%" stopColor="#A6741F" />
            </linearGradient>
          </defs>
          {/* Left & Right Outer Petals */}
          <path d="M100 112 C66 110 38 94 28 70 C54 70 78 86 100 112 Z" fill="url(#lotusSide)" opacity="0.9" />
          <path d="M100 112 C134 110 162 94 172 70 C146 70 122 86 100 112 Z" fill="url(#lotusSide)" opacity="0.9" />
          {/* Left & Right Inner Petals */}
          <path d="M100 112 C76 96 62 70 66 44 C84 56 96 80 100 112 Z" fill="url(#lotusGold)" opacity="0.92" />
          <path d="M100 112 C124 96 138 70 134 44 C116 56 104 80 100 112 Z" fill="url(#lotusGold)" opacity="0.92" />
          {/* Center Crown Petal */}
          <path d="M100 26 C82 54 80 86 100 114 C120 86 118 54 100 26 Z" fill="url(#lotusGold)" />
        </motion.svg>

        {/* Floating Golden Bindu Pearl */}
        <motion.div
          className="absolute top-6 w-2.5 h-2.5 rounded-full bg-[#FFF7E2] shadow-[0_0_14px_#F5D076]"
          style={{ transform: 'translateZ(30px)' }}
          animate={prefersReducedMotion ? undefined : { y: [0, -4, 0], opacity: [0.7, 1, 0.7] }}
          transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
        />
      </motion.div>
    </div>
  );
}
