export default function DawaTrackIcon({ size = 34, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="3"
        y="3"
        width="42"
        height="42"
        rx="13"
        fill="#047857"
        stroke="#a7f3d0"
        strokeWidth="2"
      />
      <path
        d="M21 12H27V21H36V27H27V36H21V27H12V21H21V12Z"
        fill="#d1fae5"
        fillOpacity="0.22"
      />
      <g transform="rotate(-38 24 24)">
        <rect x="12" y="18.5" width="24" height="11" rx="5.5" fill="#ffffff" />
        <path
          d="M24 18.5H30.5C33.5376 18.5 36 20.9624 36 24C36 27.0376 33.5376 29.5 30.5 29.5H24V18.5Z"
          fill="#fde047"
        />
        <line
          x1="24"
          y1="18.5"
          x2="24"
          y2="29.5"
          stroke="#065f46"
          strokeWidth="1.75"
        />
      </g>
      <circle
        cx="36"
        cy="12"
        r="4.5"
        fill="#fde047"
        stroke="#064e3b"
        strokeWidth="1.5"
      />
    </svg>
  )
}