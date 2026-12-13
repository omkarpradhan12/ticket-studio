export const PAPER_PATTERNS = Object.freeze([
  { id: "none", name: "None" },
  { id: "wave", name: "Waves" },
  { id: "halftone", name: "Halftone" },
  { id: "hatching", name: "Hatching" },
  { id: "crosshatch", name: "Crosshatch" },
  { id: "linen", name: "Linen" },
  { id: "stripes", name: "Stripes" },
  { id: "grid", name: "Grid" },
  { id: "herringbone", name: "Chevron" },
  { id: "grooves", name: "Vinyl grooves" },
  { id: "stipple", name: "Paper stipple" },
  { id: "checker", name: "Micro check" },
  { id: "guilloche", name: "Security guilloche" },
  { id: "diag_rib", name: "Diagonal twill" },
  { id: "stars", name: "Starfield dots" }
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
    case "grooves":
      return `<pattern id="${id}" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="2.8" fill="none" stroke="${strokeColor}" stroke-width="${sw(.32)}"/><circle cx="7" cy="7" r="5.6" fill="none" stroke="${strokeColor}" stroke-width="${sw(.32)}"/></pattern>`;
    case "stipple":
      return `<pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="2" cy="3" r="${sw(.42)}" fill="${strokeColor}"/><circle cx="7.5" cy="2" r="${sw(.35)}" fill="${strokeColor}"/><circle cx="5" cy="7" r="${sw(.46)}" fill="${strokeColor}"/><circle cx="8.5" cy="8.2" r="${sw(.32)}" fill="${strokeColor}"/></pattern>`;
    case "checker":
      return `<pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse"><rect x="0" y="0" width="3" height="3" fill="${strokeColor}" fill-opacity=".42"/><rect x="3" y="3" width="3" height="3" fill="${strokeColor}" fill-opacity=".42"/></pattern>`;
    case "guilloche":
      return `<pattern id="${id}" width="16" height="10" patternUnits="userSpaceOnUse"><path d="M0 5C4 1 12 9 16 5M0 5C4 9 12 1 16 5" fill="none" stroke="${strokeColor}" stroke-width="${sw(.38)}"/></pattern>`;
    case "diag_rib":
      return `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><path d="M0 2H8M0 6H8" stroke="${strokeColor}" stroke-width="${sw(.5)}" stroke-dasharray="3 1" fill="none"/></pattern>`;
    case "stars":
      return `<pattern id="${id}" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M4 1.5V6.5M1.5 4H6.5" stroke="${strokeColor}" stroke-width="${sw(.42)}" stroke-linecap="round"/><circle cx="11" cy="10.5" r="${sw(.55)}" fill="${strokeColor}"/></pattern>`;
    default:
      return "";
  }
}
