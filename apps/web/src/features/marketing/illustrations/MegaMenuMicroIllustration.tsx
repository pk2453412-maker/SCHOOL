export function MegaMenuMicroIllustration({
  category,
}: {
  category: "Manage" | "Educate" | "Connect" | "Understand";
}) {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      {category === "Manage" && (
        <>
          <rect x="3" y="5" width="22" height="18" stroke="#081B38" strokeWidth="1.4" />
          <path d="M3 11H25M10 11V23" stroke="#1746D1" strokeWidth="1.4" />
        </>
      )}
      {category === "Educate" && (
        <>
          <polygon points="14,4 25,10 14,16 3,10" stroke="#081B38" strokeWidth="1.4" fill="#BCE6CB" fillOpacity="0.5" />
          <path d="M6 12.5V20L14 24L22 20V12.5" stroke="#081B38" strokeWidth="1.4" />
        </>
      )}
      {category === "Connect" && (
        <>
          <rect x="4" y="4" width="12" height="16" stroke="#081B38" strokeWidth="1.4" />
          <rect x="13" y="9" width="11" height="15" fill="#FFFFFF" stroke="#1746D1" strokeWidth="1.4" />
          <circle cx="18.5" cy="16.5" r="2" fill="#FFCB70" />
        </>
      )}
      {category === "Understand" && (
        <>
          <rect x="4" y="15" width="5" height="9" fill="#BCE6CB" stroke="#081B38" strokeWidth="1.3" />
          <rect x="11.5" y="10" width="5" height="14" fill="#FFCB70" stroke="#081B38" strokeWidth="1.3" />
          <rect x="19" y="5" width="5" height="19" fill="#1746D1" stroke="#081B38" strokeWidth="1.3" />
        </>
      )}
    </svg>
  );
}
