export function Mark({ size = 33 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 32 32">
      <rect width="32" height="32" rx="8" fill="#03040A" />
      <rect
        x="4"
        y="4"
        width="24"
        height="24"
        rx="7.5"
        fill="none"
        stroke="#D2FB5A"
        strokeWidth="2"
      />
      <rect
        x="9.5"
        y="9.5"
        width="13"
        height="13"
        rx="4"
        fill="none"
        stroke="#D2FB5A"
        strokeWidth="2"
        opacity=".8"
      />
      <rect x="13.5" y="13.5" width="5" height="5" rx="1.5" fill="#D2FB5A" />
    </svg>
  );
}
export function Arrow({ small = false }: { small?: boolean }) {
  return (
    <svg
      aria-hidden
      width={small ? 28 : 34}
      height={small ? 18 : 22}
      viewBox="0 0 34 22"
      fill="none"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2 4.5c8 0 8.4 6.5 17.3 6.5" stroke={small ? "#589956" : "#7AD9C3"} />
      <path d="M2 17.5C10.5 17.5 10.8 11 19.3 11" stroke={small ? "#63945F" : "#A3E5CC"} />
      <path
        d="M2 11h28m-6.5-6.5L30 11l-6.5 6.5"
        stroke={small ? "#184937" : "#D9FD8C"}
        strokeWidth="2.1"
      />
    </svg>
  );
}
