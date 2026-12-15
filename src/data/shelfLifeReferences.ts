/**
 * Full citations for the cauliflower shelf-life estimator.
 * These are external scientific / extension sources, not measurements of the
 * BIO BROWN prototype. The estimator's numbers are derived from them; see
 * `src/lib/shelfLife.ts` for the exact equations and heuristic factors.
 */

export interface ShelfLifeReference {
  id: string;
  short: string;
  citation: string;
  url: string;
  facts: string[];
}

export const SHELF_LIFE_REFERENCES: ShelfLifeReference[] = [
  {
    id: "ucdavis-cauliflower",
    short: "UC Davis Postharvest Center — Cauliflower (2023)",
    citation:
      "Cantwell, M. & Suslow, T. (last updated 2023). Cauliflower: Recommendations for Maintaining Postharvest Quality. UC Davis Postharvest Research and Extension Center, Department of Plant Sciences.",
    url: "https://postharvest.ucdavis.edu/produce-facts-sheets/cauliflower",
    facts: [
      "Optimum temperature 0 °C (32 °F); optimum relative humidity 95–98 %.",
      "Storage generally not recommended for more than 3 weeks at 0 °C; wilting, browning, leaf yellowing and decay increase beyond 3–4 weeks or at warmer temperatures.",
      "Respiration: 8–9 ml CO₂/kg·h at 0 °C, 10–11 at 5 °C, 16–18 at 10 °C, 21–25 at 15 °C, 37–42 at 20 °C, 43–48 at 25 °C — the source of the Q10 ≈ 2.0–2.3 scaling used here.",
      "Freezing injury begins at −0.8 °C; symptoms include a water-soaked, greyish curd and soft-rot invasion.",
      "Cauliflower is highly sensitive to ethylene; condensation and free water favour bacterial soft rot (Erwinia, Pseudomonas) and grey mould (Botrytis).",
    ],
  },
  {
    id: "usda-hb66",
    short: "USDA Agriculture Handbook 66 (2002)",
    citation:
      "Kader, A. A. (ed.) (2002). The Commercial Storage of Fruits, Vegetables, and Florist and Nursery Stocks. USDA Agriculture Handbook 66. USDA Agricultural Research Service.",
    url: "https://www.ars.usda.gov/ARSUserFiles/oc/np/CommercialStorage/CommercialStorage.pdf",
    facts: [
      "Corroborates near-0 °C storage and 95–98 % RH for cauliflower, with a storage life of roughly 2–4 weeks.",
      "Provides the general postharvest framework: respiration and transpiration rise with temperature; water loss causes wilting and shrivelling.",
    ],
  },
  {
    id: "hruschka-1977",
    short: "USDA weight-loss & shrivel report (1977)",
    citation:
      "Hruschka, H. W. (1977). Postharvest Weight Loss and Shrivel in Five Fruits and Five Vegetables. USDA Agricultural Marketing Service, Marketing Research Report No. 1059. DOI: 10.22004/ag.econ.313267.",
    url: "https://ideas.repec.org/p/ags/uamsmr/313267.html",
    facts: [
      "Shows that visible shrivel corresponds to measurable cumulative weight loss in fresh produce — the basis for treating mass loss as a quality discount.",
      "The 5 % figure is used here only as a broad heuristic marketability reference, not as a cauliflower-specific threshold or a safety limit.",
    ],
  },
];

export const SHELF_LIFE_METHOD =
  "Base life 24 days (published 3–4 week window at 0 °C / 95–98 % RH) × temperature factor (Q10 2.2 from the UC Davis respiration table) × humidity factor × condensation penalty × mass-loss discount × appearance discount. Elapsed storage days are subtracted before the mass-loss and appearance discounts. The range uses the 3-week and 4-week bounds and Q10 2.0–2.3. All discounts are documented heuristics, not measured kinetics.";
