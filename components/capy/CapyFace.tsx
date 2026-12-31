// Capy, the site guide: a capybara's face in the ink of the home page's drawings.
// It wears an orange on its head, and a Santa hat in the New Year season
// (globals.css shows one or the other by the "festive" class on <html>).
export function CapyFace({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" aria-hidden="true" focusable="false" style={{ display: 'block', overflow: 'visible' }}>
      <g stroke="#071f4c" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="29" cy="27" rx="5.5" ry="6" fill="#8f5f38"/><ellipse cx="67" cy="27" rx="5.5" ry="6" fill="#8f5f38"/>
      <path fill="#bd8550" d="M26 46c0-15 8-23 22-23s22 8 22 23v19c0 13-8 20-22 20s-22-7-22-20z"/>
      <path fill="#d8a873" d="M31 64c0-9 7-13 17-13s17 4 17 13c0 10-7 16-17 16s-17-6-17-16z"/>
      <path fill="none" d="M48 66v4.500M43 74c3 2.500 7 2.500 10 0"/>
      </g>
      <ellipse cx="42" cy="58.5" rx="2.3" ry="3.2" fill="#071f4c" transform="rotate(18 42 58.500)"/><ellipse cx="54" cy="58.5" rx="2.3" ry="3.2" fill="#071f4c" transform="rotate(-18 54 58.500)"/>
      <circle cx="34" cy="42.5" r="2.9" fill="#071f4c"/><circle cx="62" cy="42.5" r="2.9" fill="#071f4c"/>
      <circle cx="35" cy="41.6" r=".9" fill="#fff"/><circle cx="63" cy="41.6" r=".9" fill="#fff"/>
      <circle cx="29" cy="52" r="3.6" fill="#ff9db5" opacity=".5"/><circle cx="67" cy="52" r="3.6" fill="#ff9db5" opacity=".5"/>
      <g className="capy-orange" stroke="#071f4c" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round"><circle cx="48" cy="16" r="8.5" fill="#ffb347"/><path d="M48 8c1-3 4-5 7-4-1 3-4 5-7 4z" fill="#5fd0a0"/></g>
      <g className="capy-hat" transform="rotate(-10 48 22)" strokeLinejoin="round">
      <path d="M29 25C30 8 43 0 54 4c8 3 12 11 14 19-5-5-9-6-14-5l5 8z" fill="#e5484d" stroke="#071f4c" strokeWidth="2.4"/>
      <rect x="24" y="20" width="39" height="10.5" rx="5.25" fill="#fff" stroke="#071f4c" strokeWidth="2.4"/>
      <circle cx="69" cy="24" r="5.2" fill="#fff" stroke="#071f4c" strokeWidth="2.4"/>
      </g>
    </svg>
  )
}
