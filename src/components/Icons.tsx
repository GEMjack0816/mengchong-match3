interface IconProps {
  size?: number;
  className?: string;
}

export function CoinIcon({ size = 16, className }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="13.2" fill="#F0B429" stroke="#C9841A" strokeWidth="1.6" />
      <circle cx="16" cy="16" r="9.4" fill="#FFE08A" stroke="#E0A100" strokeWidth="1.2" />
      <ellipse cx="12.2" cy="11.6" rx="3.4" ry="2" fill="rgba(255,255,255,0.7)" />
      <path d="M16 10.2v11.6M12.4 13.4h7.2M12.4 18.6h7.2" stroke="#C9841A" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function FishIcon({ size = 16, className }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <ellipse cx="14.2" cy="16" rx="9.2" ry="6.2" fill="#7EC8E8" stroke="#3E8FB0" strokeWidth="1.4" />
      <path d="M22.4 16 L29 10.6 V21.4 Z" fill="#5BB4D6" stroke="#3E8FB0" strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="10.2" cy="14.6" r="1.3" fill="#2F3B4A" />
      <circle cx="9.8" cy="14.2" r="0.45" fill="#fff" />
      <path d="M8.4 18.4c2.2 1.4 5.4 1.4 7.6 0" stroke="#3E8FB0" strokeWidth="1.1" fill="none" strokeLinecap="round" />
      <ellipse cx="13.4" cy="13.2" rx="2.4" ry="1.2" fill="rgba(255,255,255,0.45)" />
    </svg>
  );
}

export function WalletAmount({ fish, coins, stars }: { fish: number; coins: number; stars?: number }) {
  return (
    <span className="wallet-amount">
      <FishIcon size={15} />
      <span>{fish}</span>
      <CoinIcon size={15} />
      <span>{coins}</span>
      {stars != null && <span>⭐ {stars}</span>}
    </span>
  );
}
