export interface Photo {
  id: string;
  file: string;
  alt: string;
  caption: string;
  credit: string;
  url: string;
  w: number;
  h: number;
}

const P = (id: string, file: string, alt: string, caption: string, credit: string, url: string, w: number, h: number): Photo => ({
  id, file, alt, caption, credit, url, w, h,
});

/** All photographs are external reference images from Pexels (free licence). None is a photo of the BIO BROWN prototype. */
export const PHOTOS = {
  cauliflowerField: P("cf", "cauliflower-field", "Heads of fresh cauliflower with green leaves", "Reference photo: fresh cauliflower heads", "Polina Kovaleva / Pexels", "https://www.pexels.com/photo/close-up-shot-of-cauliflowers-7572005/", 1400, 934),
  cauliflowerMacro: P("cm", "cauliflower-macro", "Macro of cauliflower curd florets", "Reference photo: cauliflower curd, macro", "Arina Krasnikova / Pexels", "https://www.pexels.com/photo/macro-shot-photography-of-cauliflower-6316512/", 1400, 934),
  cabbageHalf: P("cb", "red-cabbage-half", "Red cabbage cut in half showing its purple interior", "Reference photo: red cabbage cross-section", "Laker / Pexels", "https://www.pexels.com/photo/half-of-fresh-cabbage-on-table-6157038/", 1400, 1108),
  cabbageSlice: P("cs", "red-cabbage-slice", "Hand holding a slice of red cabbage", "Reference photo: sliced red cabbage", "MART PRODUCTION / Pexels", "https://www.pexels.com/photo/a-person-holding-sliced-cabbage-7890040/", 1400, 2100),
  turmeric: P("tu", "turmeric", "Turmeric powder and root on a dark wooden surface", "Reference photo: turmeric root and powder", "Karl Solano / Pexels", "https://www.pexels.com/photo/close-up-shot-of-turmeric-powder-6220710/", 1400, 934),
  kraft: P("kr", "kraft-boxes", "Brown cardboard boxes on an orange background", "Reference photo: cardboard packaging", "Harper Sunday / Pexels", "https://www.pexels.com/photo/close-up-of-cardboard-boxes-and-lids-17260157/", 1400, 2100),
  arduino: P("ar", "arduino", "Arduino Uno board on a yellow background", "Reference photo: an Arduino Uno board", "Tanha Tamanna Syed / Pexels", "https://www.pexels.com/photo/arduino-microcontroller-on-yellow-background-35673120/", 1400, 2100),
  cabbageDye: P("cd", "cabbage-dye", "Eggs dyed blue with natural red-cabbage pigment", "Reference photo: natural dyeing with red cabbage pigment", "Leeloo The First / Pexels", "https://www.pexels.com/photo/photo-of-creative-process-of-blue-eggs-6534405/", 1400, 934),
} as const;

export const CREDIT_LIST = Object.values(PHOTOS);

export const SCIENCE_REFERENCES = [
  "López Angulo (2024). MQ-135 calibration relationship: log10(Rs/R0) = −0.3679·log10(CO₂) + 0.8819.",
  "Zhengzhou Winsen Electronics Technology Co., Ltd. (2021). MQ-135 gas sensor datasheet (voltage-divider relationship Rs = (Vc/Vout − 1)·RL).",
  "Cantwell & Suslow (2023). UC Davis cauliflower fact sheet: 0 °C, 95–98 % RH, 3–4 weeks; respiration 8–9 ml CO₂/kg·h at 0 °C. Basis of the shelf-life estimator at /analyzer.",
  "Abedi-Firoozjah et al. (2022). Red cabbage anthocyanins as pH-sensitive pigments. Polymers 14(8), 1629. doi:10.3390/polym14081629 — literature reference at /pigment-lab.",
  "Demirtas et al. (2025). Zein–curcumin composite films for sea bream freshness. Foods 14(22), 3846. doi:10.3390/foods14223846 — literature reference at /pigment-lab.",
  "Han et al. (2023). Zein/shellac composite film loaded with curcumin. Foods 12(8), 1577. doi:10.3390/foods12081577.",
];
