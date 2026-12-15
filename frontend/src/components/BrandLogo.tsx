type BrandLogoProps = {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  tone?: "dark" | "light";
  className?: string;
};

const sizes = {
  sm: { mark: "h-8 w-8 rounded-lg", icon: "h-4 w-4", text: "text-sm" },
  md: { mark: "h-9 w-9 rounded-xl", icon: "h-[18px] w-[18px]", text: "text-base" },
  lg: { mark: "h-10 w-10 rounded-xl", icon: "h-5 w-5", text: "text-lg" },
};

export function BrandMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br from-blue-700 via-blue-600 to-emerald-600 text-white shadow-sm shadow-blue-900/15 ring-1 ring-white/15 ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" fill="none" className="h-[58%] w-[58%]">
        <path
          d="M6.5 7.5A3.5 3.5 0 0 1 10 4h4a3.5 3.5 0 0 1 3.5 3.5v2A3.5 3.5 0 0 1 14 13h-2l-2.6 2.6c-.47.47-1.27.14-1.27-.53V13A3.5 3.5 0 0 1 6.5 9.5v-2Z"
          fill="white"
          fillOpacity="0.96"
        />
        <path d="M9.2 8.4h5.6M9.2 10.8h3.2" stroke="#2563eb" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="16.8" cy="15.8" r="3.2" fill="#34d399" />
        <path d="m15.4 15.8 1 1 1.9-2.1" stroke="white" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export default function BrandLogo({ size = "md", showWordmark = true, tone = "dark", className = "" }: BrandLogoProps) {
  const s = sizes[size];
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <BrandMark className={`${s.mark}`} />
      {showWordmark && (
        <span className={`${s.text} font-bold tracking-tight ${tone === "light" ? "text-white" : "text-slate-900"}`}>
          ParentConnect
        </span>
      )}
    </span>
  );
}
