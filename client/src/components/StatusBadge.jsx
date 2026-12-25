export function StatusBadge({ status }) {
  const config = {
    'Needs review': {
      classes: 'bg-red-50 text-red-700 border-red-200',
      icon: (
        <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="10" cy="10" r="7" />
          <path d="M10 6.5v4" strokeLinecap="round" />
          <circle cx="10" cy="13.5" r="0.5" fill="currentColor" />
        </svg>
      )
    },
    'Auto-checked': {
      classes: 'bg-[#EDE7FE] text-[#5B2ED6] border-[#D7C7FC]',
      icon: (
        <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M7 3h6M8.5 3v4.5L5 14a2 2 0 0 0 1.7 3h6.6a2 2 0 0 0 1.7-3l-3.5-6.5V3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    },
    Verified: {
      classes: 'bg-[#6D3FE8] text-white border-[#6D3FE8]',
      icon: (
        <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <path d="M4.5 10.5l3.5 3.5 7.5-8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    }
  };

  const current = config[status] || {
    classes: 'bg-[#F4F0FF] text-[#1E1147]/80 border-[#E5DCFA]',
    icon: config['Needs review'].icon
  };

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${current.classes}`}>
      {current.icon}
      <span>{status || 'Needs review'}</span>
    </span>
  );
}
