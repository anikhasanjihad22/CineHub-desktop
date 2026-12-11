const p = {fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round', viewBox: '0 0 24 24'} as const;
export const IconHome = () => (<svg {...p}><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" /></svg>);
export const IconSearch = () => (<svg {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>);
export const IconLibrary = () => (<svg {...p}><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z" /></svg>);
export const IconSettings = () => (<svg {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>);
export const IconPlay = () => (<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z" /></svg>);
export const IconPause = () => (<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4.5" height="16" rx="1.3" /><rect x="13.5" y="4" width="4.5" height="16" rx="1.3" /></svg>);
export const IconBack = () => (<svg {...p}><path d="m15 5-7 7 7 7" /></svg>);
export const IconFull = () => (<svg {...p}><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>);
export const IconBack10 = () => (<svg {...p}><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /><text x="8.2" y="15.2" fontSize="7.5" fill="currentColor" stroke="none" fontWeight="700">10</text></svg>);
export const IconFwd10 = () => (<svg {...p}><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /><text x="8.2" y="15.2" fontSize="7.5" fill="currentColor" stroke="none" fontWeight="700">10</text></svg>);
export const IconVolume = () => (<svg {...p}><path d="M11 5 6 9H3v6h3l5 4z" /><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12" /></svg>);
export const IconBookmark = ({on}: {on?: boolean}) => (<svg {...p} fill={on ? 'currentColor' : 'none'}><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z" /></svg>);
export const IconLive = () => (<svg {...p}><rect x="3" y="6" width="18" height="13" rx="3" /><path d="m8 2.5 4 3.5 4-3.5" /></svg>);
export const IconDownload = () => (<svg {...p}><path d="M12 4v11m0 0 4-4m-4 4-4-4M5 20h14" /></svg>);

const brand = {fill: 'currentColor', viewBox: '0 0 24 24'} as const;
export const SocialIcon = ({name}: {name: string}) => {
  switch (name) {
    case 'google':
      return (<svg viewBox="0 0 24 24"><path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.8-5.5 3.8a6.1 6.1 0 0 1 0-12.2c1.9 0 3.1.8 3.8 1.5l2.6-2.5A9.5 9.5 0 0 0 12 2.5a9.5 9.5 0 1 0 0 19c5.5 0 9.1-3.8 9.1-9.3 0-.6-.1-1.1-.2-1.6z" /></svg>);
    default:
      return (<svg {...brand}><path d="M21.400 4.300 2.900 11.500c-1.300.5-1.200 1.200-.2 1.500l4.700 1.500 1.800 5.600c.2.600.1.800.7.800.5 0 .7-.2 1-.5l2.300-2.300 4.800 3.600c.9.500 1.500.2 1.700-.8l3.100-14.900c.3-1.200-.5-1.800-1.400-1.400zM8.600 13.800l9.300-5.900c.4-.3.800-.1.500.2l-7.700 7.200-.3 3.200z" /></svg>);
  }
};
