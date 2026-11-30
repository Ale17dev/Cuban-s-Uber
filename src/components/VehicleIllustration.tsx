import React from 'react';
import { VehicleCategory } from '../types/cubanUber';

export const VehicleIllustration: React.FC<{
  category: VehicleCategory;
  className?: string;
}> = ({ category, className = 'w-14 h-9' }) => {
  switch (category) {
    case 'almendron':
      // Classic 1957 Chevy Bel Air side silhouette
      return (
        <svg viewBox="0 0 80 44" className={className} fill="none">
          <ellipse cx="40" cy="39" rx="33" ry="3.5" fill="rgba(0,0,0,0.45)" />
          <path
            d="M8 28C8 24 12 22 18 21L27 13C30 10.5 36 10 44 10.5L54 18L71 20C74 20.5 76 23 76 26.5V31H8V28Z"
            fill="#E11D48"
          />
          {/* White classic 50s two-tone fin stripe */}
          <path d="M44 23L75 21.5V26.5L44 26V23Z" fill="#FFF1F2" />
          {/* Cabin windows */}
          <path d="M29 14.5L22 21H39V13.5C34 13.5 31 13.8 29 14.5Z" fill="#18181B" />
          <path d="M42 13.5V21H52L45 14C44 13.6 43 13.5 42 13.5Z" fill="#18181B" />
          {/* Chrome bumpers */}
          <rect x="5" y="28" width="6" height="4" rx="2" fill="#E4E4E7" />
          <rect x="71" y="28" width="6" height="4" rx="2" fill="#E4E4E7" />
          {/* Whitewall tires */}
          <circle cx="22" cy="32" r="7" fill="#18181B" />
          <circle cx="22" cy="32" r="4.5" fill="#FAFAFA" />
          <circle cx="22" cy="32" r="2.5" fill="#71717A" />
          <circle cx="60" cy="32" r="7" fill="#18181B" />
          <circle cx="60" cy="32" r="4.5" fill="#FAFAFA" />
          <circle cx="60" cy="32" r="2.5" fill="#71717A" />
        </svg>
      );

    case 'motorina':
      // Sleek Electric Scooter (Motorina)
      return (
        <svg viewBox="0 0 80 44" className={className} fill="none">
          <ellipse cx="40" cy="39" rx="26" ry="3" fill="rgba(0,0,0,0.45)" />
          <path
            d="M22 28C22 22 27 19 34 19H43L48 27L54 14H49"
            stroke="#38BDF8"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M20 26C22 20 29 19 38 20L44 29H20V26Z" fill="#0284C7" />
          {/* Seat */}
          <rect x="25" y="16" width="16" height="4.5" rx="2.2" fill="#18181B" />
          {/* Headlight */}
          <circle cx="56" cy="15" r="3" fill="#FDE047" />
          {/* Wheels */}
          <circle cx="23" cy="32" r="6.5" fill="#18181B" stroke="#71717A" strokeWidth="1.5" />
          <circle cx="23" cy="32" r="2.5" fill="#38BDF8" />
          <circle cx="57" cy="32" r="6.5" fill="#18181B" stroke="#71717A" strokeWidth="1.5" />
          <circle cx="57" cy="32" r="2.5" fill="#38BDF8" />
        </svg>
      );

    case 'bicitaxi':
      // Canopy Bicitaxi
      return (
        <svg viewBox="0 0 80 44" className={className} fill="none">
          <ellipse cx="40" cy="39" rx="28" ry="3" fill="rgba(0,0,0,0.45)" />
          {/* Canopy top */}
          <path d="M16 12H45L49 16H14L16 12Z" fill="#10B981" />
          {/* Cabin frame */}
          <path d="M18 16V28H42L46 22" stroke="#A1A1AA" strokeWidth="2" />
          <path d="M16 22H38V29H16V22Z" fill="#059669" />
          {/* Front bike frame */}
          <path d="M42 28L53 19L60 32" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="24" cy="32" r="7" fill="#18181B" stroke="#D4D4D8" strokeWidth="1.5" />
          <circle cx="24" cy="32" r="2.5" fill="#10B981" />
          <circle cx="59" cy="32" r="6.5" fill="#18181B" stroke="#D4D4D8" strokeWidth="1.5" />
        </svg>
      );

    case 'cocotaxi':
      // Iconic Yellow Round CocoTaxi Shell
      return (
        <svg viewBox="0 0 80 44" className={className} fill="none">
          <ellipse cx="40" cy="39" rx="27" ry="3" fill="rgba(0,0,0,0.45)" />
          <path
            d="M16 30C14 17 24 9 39 9C51 9 58 16 61 25L65 29H16Z"
            fill="#FACC15"
          />
          {/* Open side arch */}
          <path d="M27 14C36 13 46 16 50 26H26V14Z" fill="#18181B" />
          <circle cx="24" cy="32" r="6.5" fill="#18181B" stroke="#FEF08A" strokeWidth="1.5" />
          <circle cx="58" cy="32" r="6" fill="#18181B" stroke="#FEF08A" strokeWidth="1.5" />
        </svg>
      );

    case 'moderno':
    default:
      // Modern AC Sedan (Uber Comfort style)
      return (
        <svg viewBox="0 0 80 44" className={className} fill="none">
          <ellipse cx="40" cy="39" rx="32" ry="3.5" fill="rgba(0,0,0,0.45)" />
          <path
            d="M10 27C10 23.5 13 21.5 18 20.5L28 13C32 10.5 43 10.5 49 13.5L58 19.5L69 21.5C72.5 22 74 24.5 74 27.5V31H10V27Z"
            fill="#F4F4F5"
          />
          <path d="M29 14.5L22 20.5H40V13C35 13 31.5 13.5 29 14.5Z" fill="#18181B" />
          <path d="M43 13V20.5H55L48 14.2C46.5 13.3 44.8 13 43 13Z" fill="#18181B" />
          <circle cx="23" cy="32" r="6.8" fill="#18181B" stroke="#52525B" strokeWidth="1.5" />
          <circle cx="23" cy="32" r="3" fill="#E4E4E7" />
          <circle cx="59" cy="32" r="6.8" fill="#18181B" stroke="#52525B" strokeWidth="1.5" />
          <circle cx="59" cy="32" r="3" fill="#E4E4E7" />
        </svg>
      );
  }
};
