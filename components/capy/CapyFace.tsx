import { useId } from 'react'

// Capy, the site guide: a capybara in profile, drawn with soft light and fur,
// on the blue of the site. It wears a Santa hat in the New Year season and an
// orange on its head the rest of the year (globals.css shows one or the other
// by the "festive" class on <html>). The picture fills the box it is put in;
// the hat is allowed to stand out over the top of it.
export function CapyFace() {
  // gradients are found by id, and two of these pictures can be on one page
  const u = useId()
  return (
    <svg viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true" focusable="false" style={{ display: 'block', overflow: 'visible' }}>
      <defs>
        <linearGradient id={`${u}bg`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e6f0ff"/><stop offset="1" stopColor="#a6c5ff"/></linearGradient>
        <clipPath id={`${u}clip`}><circle cx="100" cy="100" r="100"/></clipPath>
        <clipPath id={`${u}headclip`}><path d="M128 50C150 50 165 68 164 98C163 122 151 138 133 143C110 149 78 151 56 147C40 144 29 133 28 115C27 100 27 86 30 76C32 68 40 63 52 62C78 60 100 50 128 50Z"/></clipPath>
        <linearGradient id={`${u}fur`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c8935d"/><stop offset=".5" stopColor="#b07a45"/><stop offset="1" stopColor="#8b5a31"/></linearGradient>
        <linearGradient id={`${u}body`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a06c3d"/><stop offset="1" stopColor="#754a28"/></linearGradient>
        <radialGradient id={`${u}muz`} gradientUnits="userSpaceOnUse" cx="46" cy="112" r="62"><stop offset="0" stopColor="#f4d9b1"/><stop offset=".5" stopColor="#deb17d" stopOpacity=".85"/><stop offset="1" stopColor="#b98248" stopOpacity="0"/></radialGradient>
        <radialGradient id={`${u}nose`} gradientUnits="userSpaceOnUse" cx="42" cy="70" r="26"><stop offset="0" stopColor="#4a3226"/><stop offset=".6" stopColor="#553a2a" stopOpacity=".9"/><stop offset="1" stopColor="#6b4a33" stopOpacity="0"/></radialGradient>
        <linearGradient id={`${u}ridge`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6f4527" stopOpacity=".55"/><stop offset="1" stopColor="#6f4527" stopOpacity="0"/></linearGradient>
        <linearGradient id={`${u}jaw`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5f3a1f" stopOpacity="0"/><stop offset="1" stopColor="#5f3a1f" stopOpacity=".45"/></linearGradient>
        <radialGradient id={`${u}orange`} cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#ffc35a"/><stop offset=".6" stopColor="#f7931e"/><stop offset="1" stopColor="#d96f0a"/></radialGradient>
        <radialGradient id={`${u}hatshade`}><stop offset="0" stopColor="#3f2512" stopOpacity=".5"/><stop offset="1" stopColor="#3f2512" stopOpacity="0"/></radialGradient>
        <linearGradient id={`${u}hat`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f0575c"/><stop offset=".6" stopColor="#d93a44"/><stop offset="1" stopColor="#ab2434"/></linearGradient>
        <linearGradient id={`${u}brim`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff"/><stop offset="1" stopColor="#d6e1f4"/></linearGradient>
        <linearGradient id={`${u}scarf`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4b7df0"/><stop offset="1" stopColor="#1d4fc4"/></linearGradient>
      </defs>
      <circle cx="100" cy="100" r="100" fill={`url(#${u}bg)`}/>
      <g clipPath={`url(#${u}clip)`}>
        <path d="M86 210C84 170 104 134 142 130c34-3 62 28 66 80z" fill={`url(#${u}body)`}/>
        <g fill="none" stroke="#5f3b20" strokeWidth="1.8" strokeLinecap="round" opacity=".28"><path d="M152 152c3 4 5 9 6 14M136 160c3 4 4 9 5 13M168 152c3 4 5 8 6 13M160 172c2 4 3 8 4 12M144 178c2 4 3 7 3 11"/></g>
        <path d="M110 134c16 12 40 12 58-3l7 15c-22 17-52 17-72 2z" fill={`url(#${u}scarf)`}/>
        <path d="M112 137c16 9 38 9 54-2" fill="none" stroke="#8fb0ff" strokeWidth="2" strokeLinecap="round" opacity=".7"/>
        <path d="M120 149l-7 36 17 4 7-36z" fill="#2a5bd3"/>
        <ellipse cx="128" cy="143" rx="42" ry="9" fill="#0b2a6b" opacity=".22"/>
        <path d="M113 185l17 4" stroke="#fff" strokeWidth="2.4" opacity=".55"/>
      </g>
      <g transform="rotate(30 153 68)">
        <ellipse cx="153" cy="66" rx="10" ry="12" fill="#84542e"/>
        <ellipse cx="152" cy="68" rx="5.5" ry="7.5" fill="#553420"/>
        <ellipse cx="151.5" cy="70" rx="2.6" ry="4.5" fill="#b97f6e" opacity=".7"/>
      </g>
      <path d="M128 50C150 50 165 68 164 98C163 122 151 138 133 143C110 149 78 151 56 147C40 144 29 133 28 115C27 100 27 86 30 76C32 68 40 63 52 62C78 60 100 50 128 50Z" fill={`url(#${u}fur)`}/>
      <g clipPath={`url(#${u}headclip)`}>
        <rect x="20" y="40" width="150" height="40" fill={`url(#${u}ridge)`}/>
        <rect x="20" y="70" width="110" height="90" fill={`url(#${u}muz)`}/>
        <rect x="20" y="118" width="150" height="36" fill={`url(#${u}jaw)`}/>
        <path d="M142 58c22 8 28 44 14 72-6 10-14 16-24 20l34 6 8-92z" fill="#6b4324" opacity=".26"/>
        <ellipse className="capy-hat" cx="132" cy="58" rx="46" ry="13" fill={`url(#${u}hatshade)`}/>
        <rect x="16" y="50" width="56" height="44" fill={`url(#${u}nose)`}/>
        <g fill="none" strokeLinecap="round" strokeWidth="1.6">
          <g stroke="#6d4425" opacity=".26"><path d="M124 98c3 3 5 7 6 11M136 88c3 4 5 8 6 12M114 114c3 3 5 6 6 10M144 106c2 4 3 8 3 12M102 126c3 2 6 5 8 8M128 126c3 3 4 6 5 9M98 70c4-1 8-2 12-2M146 124c1 3 2 6 2 9M90 122c3 2 5 5 6 8"/></g>
          <g stroke="#ecc592" opacity=".32"><path d="M108 100c3 3 5 7 6 10M94 110c3 2 5 6 6 9M126 80c3 3 5 6 6 10M84 98c3 2 5 6 6 9M138 114c2 3 3 6 3 9M118 132c3 1 6 3 8 5"/></g>
        </g>
      </g>
      {/* nostrils */}
      <path d="M33 78c1-4 5-6.5 8-5.5 2 1 0.5 4.5-2.5 6-2.5 1.2-6 1.5-5.5-.500z" fill="#1c110a"/>
      <path d="M48 70c1.5-3.5 5.5-5 8-4 1.8 1 0 4-3 5.2-2.5 1-5.5.8-5-1.200z" fill="#1c110a"/>
      <path d="M35 71c4-3.5 9-5.5 15-6" fill="none" stroke="#a88368" strokeWidth="1.5" strokeLinecap="round" opacity=".55"/>
      {/* cleft and mouth */}
      <path d="M39 84c-1.5 9-1.5 18 0 27" fill="none" stroke="#5a3820" strokeWidth="2.2" strokeLinecap="round"/>
      <path d="M30 117c7 5 18 7 29 5 4-1 7-3 8-7" fill="none" stroke="#5a3820" strokeWidth="2.8" strokeLinecap="round"/>
      <path d="M40 128c7 3 16 3 23 0" fill="none" stroke="#b98858" strokeWidth="2" strokeLinecap="round" opacity=".55"/>
      {/* whiskers */}
      <g fill="#7a4d2b" opacity=".6"><circle cx="52" cy="96" r="1.3"/><circle cx="61" cy="94" r="1.3"/><circle cx="56" cy="103" r="1.3"/><circle cx="66" cy="102" r="1.3"/><circle cx="70" cy="95" r="1.3"/></g>
      <g fill="none" stroke="#fff3df" strokeWidth="1.1" strokeLinecap="round" opacity=".8"><path d="M52 96c-9 3-17 8-23 15M56 103c-8 4-14 10-18 18M61 94c-10 0-20 3-29 9"/></g>
      {/* eye */}
      <g transform="translate(116.5 79) scale(1.14) translate(-112.5 -82)">
      <ellipse cx="113" cy="81" rx="10" ry="8.5" fill="#e9c395" opacity=".4"/>
      <ellipse cx="113" cy="82" rx="6" ry="5.6" fill="#1f120a"/>
      <ellipse cx="113" cy="83" rx="4.2" ry="3.8" fill="#4a2a14"/>
      <ellipse cx="113" cy="83.5" rx="2.4" ry="2.4" fill="#120a05"/>
      <path d="M105.5 80.500C108 74 118 74 120.5 80.500C116 78 110 78 105.5 80.500Z" fill="#a8733f"/>
      <path d="M105 81c3-4 13-4 16 0" fill="none" stroke="#3d2412" strokeWidth="2.2" strokeLinecap="round"/>
      <circle cx="110.8" cy="81.2" r="1.7" fill="#fff"/>
      <path d="M107 87.500c3 2 9 2 12 0" fill="none" stroke="#7d5030" strokeWidth="1.4" strokeLinecap="round" opacity=".55"/>
      </g>
      {/* an orange on the head outside the season */}
      <g className="capy-orange">
        <ellipse cx="126" cy="50" rx="17" ry="4" fill="#4a2c16" opacity=".3"/>
        <circle cx="126" cy="31" r="20" fill={`url(#${u}orange)`}/>
        <path d="M112 24c3-6 9-10 16-10" fill="none" stroke="#ffe2a8" strokeWidth="3" strokeLinecap="round" opacity=".7"/>
        <path d="M126 12c0-4 1-7 3-9" fill="none" stroke="#5b3a1c" strokeWidth="2.5" strokeLinecap="round"/>
        <path d="M128 9c5-7 14-8 20-4-4 7-13 9-20 4z" fill="#4caf50"/>
        <path d="M129 9c6-2 12-3 18-4" fill="none" stroke="#2e7d32" strokeWidth="1.2" strokeLinecap="round"/>
      </g>
      {/* hat */}
      <g className="capy-hat" transform="translate(2 -3)">
        <path d="M94 50C94 18 124-4 150 4c18 6 28 24 30 46-8-8-16-10-24-8l4 10z" fill={`url(#${u}hat)`}/>
        <path d="M150 4c18 6 28 24 30 46-8-8-16-10-24-8-2-14-4-26-6-38z" fill="#8f1d2c" opacity=".35"/>
        <path d="M102 40C106 20 126 6 146 8" fill="none" stroke="#ff9a9a" strokeWidth="3" strokeLinecap="round" opacity=".55"/>
        <g transform="rotate(-9 128 52)">
          <rect x="88" y="42" width="80" height="21" rx="10.5" fill={`url(#${u}brim)`} stroke="#c4d0e6" strokeWidth="1"/>
          <g fill="none" stroke="#c9d6ec" strokeWidth="1.5" strokeLinecap="round" opacity=".8"><path d="M100 58c2-3 2-6 0-9M114 59c2-3 2-6 0-9M128 59c2-3 2-6 0-9M142 59c2-3 2-6 0-9M156 58c2-3 2-6 0-9"/></g>
        </g>
        <circle cx="182" cy="54" r="10.5" fill={`url(#${u}brim)`} stroke="#c4d0e6" strokeWidth="1"/>
        <path d="M176 58c3 3 8 3 11 0" fill="none" stroke="#c9d6ec" strokeWidth="1.5" strokeLinecap="round"/>
      </g>
    </svg>
  )
}
