export function Logo({
  dark = false,
  size = 'md',
}: {
  dark?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const iconBox =
    size === 'sm'
      ? 'h-8 w-8 rounded-lg'
      : size === 'lg'
        ? 'h-11 w-11 rounded-2xl'
        : 'h-9 w-9 rounded-xl';
  const textSize =
    size === 'sm'
      ? 'text-base'
      : size === 'lg'
        ? 'text-2xl'
        : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`grid shrink-0 place-items-center bg-gradient-to-br from-brand-600 to-[#8F67F5] shadow-md shadow-brand-600/30 ${iconBox}`}
      >
        <svg
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className="h-[62%] w-[62%]"
        >
          <path
            d="M8.5 7.5L16 16.5L23.5 7.5"
            stroke="white"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M16 16.5V25"
            stroke="white"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="23.5" cy="7.5" r="2.2" fill="#E8E4F6" />
        </svg>
      </span>
      <span
        className={`font-extrabold tracking-tight ${textSize} ${
          dark ? 'text-white' : 'text-brand-900'
        }`}
        style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
      >
        Yogyata
      </span>
    </span>
  );
}
