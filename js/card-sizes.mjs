export const SIZES = {
  ticket: [59.97, 84.31],
  poker: [63.5, 88.9],
  credit: [54, 85.6],
  pvc_ntag213: [54, 85.6],
  mini: [45, 64],
  tarot: [70, 120],
  vc_eu: [85, 55],
  vc_us: [89, 51],
  vc_90: [90, 50]
};

export const isVisitingSize = cardSize => /^vc_/.test(String(cardSize || ""));
