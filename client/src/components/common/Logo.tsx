interface LogoProps {
  compact?: boolean;
  darkText?: boolean;
}

export function Logo({ compact = false, darkText = true }: LogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-white p-0.5 shadow-xs ring-1 ring-black/5">
        <img
          src="/nuvora-logo.jpg"
          alt="Nuvora logo"
          className="h-full w-full rounded-lg object-contain"
        />
      </div>
      {!compact && (
        <span
          className={`text-base font-bold tracking-tight ${
            darkText ? 'text-[#141517]' : 'text-white'
          }`}
        >
          Nuvora
        </span>
      )}
    </div>
  );
}
