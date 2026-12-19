/** Arrow for main buttons: the head sits alone at rest, and the shaft draws in as the button is pointed at. */
export function GoArrow() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className="-mr-1 size-4">
      <path d="M2.5 8h10" className="origin-right scale-x-0 [transform-box:fill-box] transition-transform duration-300 ease-(--ease-out) group-hover/button:scale-x-100" />
      <path d="M8.5 4l4 4-4 4" className="-translate-x-1.5 transition-transform duration-300 ease-(--ease-out) group-hover/button:translate-x-0" />
    </svg>
  );
}
