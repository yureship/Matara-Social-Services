import React from 'react';

interface SriLankaEmblemProps {
  className?: string;
}

export const SriLankaEmblem: React.FC<SriLankaEmblemProps> = ({ className = 'w-10 h-10' }) => {
  return (
    <svg
      viewBox="0 0 120 132"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Emblem of the Democratic Socialist Republic of Sri Lanka"
    >
      {/* Outer Ornamental Ring */}
      <circle cx="60" cy="64" r="52" stroke="#D97706" strokeWidth="2.4" fill="#064E3B" />
      <circle cx="60" cy="64" r="46" stroke="#FBBF24" strokeWidth="1.2" strokeDasharray="3 2" />

      {/* Dharmachakra at Crown */}
      <circle cx="60" cy="14" r="9" fill="#064E3B" stroke="#FBBF24" strokeWidth="1.8" />
      <circle cx="60" cy="14" r="2.5" fill="#FBBF24" />
      <path
        d="M60 5V23M51 14H69M53.6 7.6L66.4 20.4M66.4 7.6L53.6 20.4"
        stroke="#FBBF24"
        strokeWidth="1.3"
      />

      {/* Left & Right Paddy Sheaves */}
      <path
        d="M22 86C16 70 18 46 28 32C24 48 25 68 32 82"
        stroke="#FCD34D"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M98 86C104 70 102 46 92 32C96 48 95 68 88 82"
        stroke="#FCD34D"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Lotus Petals Base Ring */}
      <path
        d="M26 78C34 88 46 94 60 94C74 94 86 88 94 78C86 73 74 71 60 71C46 71 34 73 26 78Z"
        fill="#991B1B"
        stroke="#FBBF24"
        strokeWidth="1.6"
      />

      {/* Central Royal Maroon Shield with Lion Motif */}
      <circle cx="60" cy="54" r="22" fill="#7F1D1D" stroke="#FBBF24" strokeWidth="2" />
      {/* Stylized Lion Holding Sword */}
      <path
        d="M52 64C50 58 51 50 56 46C58 44 62 43 66 45C68 46 69 49 68 52C71 53 72 57 70 61L68 65H52Z"
        fill="#FBBF24"
      />
      <path d="M49 44L56 50" stroke="#FDE68A" strokeWidth="2.2" strokeLinecap="round" />

      {/* Punkalasa (Traditional Vessel of Prosperity) & Sun/Moon */}
      <circle cx="38" cy="103" r="4.5" fill="#FBBF24" />
      <path d="M82 98.5A5 5 0 1 0 82 107.5A3.8 3.8 0 1 1 82 98.5Z" fill="#FBBF24" />
      <path
        d="M52 100H68L65 114H55L52 100Z"
        fill="#F59E0B"
        stroke="#FDE68A"
        strokeWidth="1.4"
      />
      <ellipse cx="60" cy="99" rx="9" ry="3" fill="#FDE68A" />

      {/* Bottom Ribbon */}
      <path
        d="M28 117C42 122 78 122 92 117"
        stroke="#FBBF24"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
};
