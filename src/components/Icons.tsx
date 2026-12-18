const paths = {
  expand: "M4 10V4h6 M14 4h6v6 M20 14v6h-6 M10 20H4v-6",
  copy: "M9 8h10a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z M4 16V4a1 1 0 0 1 1-1h10",
  layers: "M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5",
  mic: "M8 6a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0z M5 10v2a7 7 0 0 0 14 0v-2 M12 19v3 M9 22h6",
  stop: "M6 5h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
  edit: "M4 16 17 3a1.4 1.4 0 0 1 2 0l2 2a1.4 1.4 0 0 1 0 2L8 20l-5 1z M15 5l4 4 M12 21h9",
  folder: "M2 7V5a1 1 0 0 1 1-1h6l2 3h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z M2 10h20",
  settings: "M4 7h3m4 0h9M4 17h9m4 0h3M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  save: "M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M8 3v6h7V3 M7 21v-7h10v7",
  reset: "M3 5v6h6 M3.5 10A9 9 0 1 1 5 18",
  close: "M6 6l12 12M18 6 6 18",
  plus: "M5 12h14M12 5v14",
  minus: "M5 12h14",
  left: "M20 12H4 M11 5l-7 7 7 7",
  right: "M4 12h16 M13 5l7 7-7 7",
  remove: "M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7m4-7v7",
  check: "M4 12l5 5L20 6",
  next: "M9 5l7 7-7 7",
};
export function Icon({ name, size = 20 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={name === "stop" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
