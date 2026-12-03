export const PAPER_PATTERNS = Object.freeze([
  { id: "none", name: "None" },
  { id: "wave", name: "Waves" },
  { id: "halftone", name: "Halftone" },
  { id: "hatching", name: "Hatching" },
  { id: "crosshatch", name: "Crosshatch" },
  { id: "linen", name: "Linen" },
  { id: "stripes", name: "Stripes" },
  { id: "grid", name: "Grid" },
  { id: "herringbone", name: "Chevron" }
]);

export function renderPaperPatternMarkup(patternId, id, strokeColor, strokeScale = 1) {
  const sw = width => (width * strokeScale).toFixed(2);
  switch (patternId) {
    case "wave":
      return `<pattern id="${id}" width="18" height="8" patternUnits="userSpaceOnUse"><path d="M0 4Q4.5 1 9 4T18 4" fill="none" stroke="${strokeColor}" stroke-width="${sw(.45)}"/></pattern>`;
    case "halftone":
      return `<pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="${sw(.72)}" fill="${strokeColor}"/><circle cx="4.5" cy="4.5" r="${sw(.72)}" fill="${strokeColor}"/></pattern>`;
    case "hatching":
      return `<pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 3H6" stroke="${strokeColor}" stroke-width="${sw(.42)}" fill="none"/></pattern>`;
    case "crosshatch":
      return `<pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 3.5H7M3.5 0V7" stroke="${strokeColor}" stroke-width="${sw(.38)}" fill="none"/></pattern>`;
    case "linen":
      return `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 2H4M4 6H8M2 4V8M6 0V4" stroke="${strokeColor}" stroke-width="${sw(.45)}" fill="none" stroke-linecap="square"/></pattern>`;
    case "stripes":
      return `<pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M2.5 0V5" stroke="${strokeColor}" stroke-width="${sw(.42)}" fill="none"/></pattern>`;
    case "grid":
      return `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M8 0H0V8" stroke="${strokeColor}" stroke-width="${sw(.35)}" fill="none"/></pattern>`;
    case "herringbone":
      return `<pattern id="${id}" width="10" height="8" patternUnits="userSpaceOnUse"><path d="M0 6L5 2L10 6" stroke="${strokeColor}" stroke-width="${sw(.45)}" fill="none" stroke-linejoin="round"/></pattern>`;
    default:
      return "";
  }
}
