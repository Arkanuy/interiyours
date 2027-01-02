export interface BomComponentSpec {
  componentSku: string;
  componentName: string;
  role: "Frame" | "Kaca" | "Tutup" | "Plate";
  materialCode: string;
  materialLabel: string;
  sheetSpec: string;
  /** Exact denominator: e.g. 32 means 1/32 lembar per pcs */
  piecesPerSheet: number;
  tag: "D" | "P" | "C";
  /** Amplas in m/pcs */
  sandpaperMetersPerPcs: number;
  /** Cat in ml/pcs */
  paintMlPerPcs: number;
  /** Active minutes per operator stage */
  opMinutes: { op1: number; op2: number; op3: number; op4: number };
  compatibleWith?: string;
}

export interface Lini1SetSpec {
  setSku: string;
  setName: string;
  category: "Jam Dinding" | "Cermin";
  sizeLabel: string;
  image: string;
  components: BomComponentSpec[];
}

export interface CatalogVariantSpec {
  name: string;
  sku: string;
}

export interface CatalogProductSpec {
  sku: string;
  name: string;
  category: "Jam Dinding" | "Cermin";
  subType: string;
  sizeLabel: string;
  image: string;
  setSku: string;
  sellingPriceMin: number | null;
  sellingPriceMax: number | null;
  status: "Aktif" | "Menunggu harga jual" | "BOM belum lengkap" | "Nonaktif";
  bomComplete: boolean;
  packingProfile: string;
  variants: CatalogVariantSpec[];
}

export const LINI1_SET_SPECS: Lini1SetSpec[] = [
  {
    setSku: "SET-J-EFRA-29",
    setName: "Set EFRA 29",
    category: "Jam Dinding",
    sizeLabel: "29 cm",
    image: "/atelier-assets/Studio.png",
    components: [
      {
        componentSku: "FJ-EFRA-29",
        componentName: "Frame EFRA 29 cm",
        role: "Frame",
        materialCode: "MDF-5MM",
        materialLabel: "MDF 5 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 23,
        tag: "C",
        sandpaperMetersPerPcs: 0.05,
        paintMlPerPcs: 12,
        opMinutes: { op1: 5.5, op2: 0, op3: 1.5, op4: 1.5 },
        compatibleWith: "CC-B-29",
      },
      {
        componentSku: "TJ-EFRA-29",
        componentName: "Tutup EFRA 29 cm",
        role: "Tutup",
        materialCode: "MDF-3MM",
        materialLabel: "MDF 3 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 32,
        tag: "D",
        sandpaperMetersPerPcs: 0.02,
        paintMlPerPcs: 6,
        opMinutes: { op1: 2.0, op2: 0, op3: 0.5, op4: 0.5 },
      },
    ],
  },
  {
    setSku: "SET-J-K-29",
    setName: "Set Jam Kotak 29 × 29",
    category: "Jam Dinding",
    sizeLabel: "29 × 29 cm",
    image: "/atelier-assets/Kotak29.png",
    components: [
      {
        componentSku: "FJ-K-29",
        componentName: "Frame Jam Kotak 29 × 29",
        role: "Frame",
        materialCode: "MDF-6MM",
        materialLabel: "MDF Rangka 6 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 32,
        tag: "P",
        sandpaperMetersPerPcs: 0.05,
        paintMlPerPcs: 12,
        opMinutes: { op1: 5.5, op2: 0, op3: 1.2, op4: 1.2 },
      },
      {
        componentSku: "TJ-K-29",
        componentName: "Tutup Jam Kotak 29 × 29",
        role: "Tutup",
        materialCode: "MDF-3MM",
        materialLabel: "MDF 3 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 32,
        tag: "D",
        sandpaperMetersPerPcs: 0.02,
        paintMlPerPcs: 6,
        opMinutes: { op1: 2.0, op2: 0, op3: 0.5, op4: 0.5 },
      },
    ],
  },
  {
    setSku: "SET-J-PP-2938",
    setName: "Set Jam 29 × 38",
    category: "Jam Dinding",
    sizeLabel: "29 × 38 cm",
    image: "/atelier-assets/Persegi.png",
    components: [
      {
        componentSku: "FJ-PP-2938",
        componentName: "Frame Jam 29 × 38",
        role: "Frame",
        materialCode: "MDF-6MM",
        materialLabel: "MDF Rangka 6 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 24,
        tag: "P",
        sandpaperMetersPerPcs: 0.06,
        paintMlPerPcs: 14,
        opMinutes: { op1: 6.0, op2: 0, op3: 1.5, op4: 1.5 },
      },
      {
        componentSku: "TJ-PP-2938",
        componentName: "Tutup Jam 29 × 38",
        role: "Tutup",
        materialCode: "MDF-3MM",
        materialLabel: "MDF 3 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 24,
        tag: "D",
        sandpaperMetersPerPcs: 0.03,
        paintMlPerPcs: 8,
        opMinutes: { op1: 2.0, op2: 0, op3: 0.5, op4: 0.5 },
      },
    ],
  },
  {
    setSku: "PJ-N-29",
    setName: "Plate Jam Normal 29",
    category: "Jam Dinding",
    sizeLabel: "29 cm",
    image: "/atelier-assets/ABS.png",
    components: [
      {
        componentSku: "PJ-N-29",
        componentName: "Plate Jam Normal 29 cm",
        role: "Plate",
        materialCode: "MDF-6MM",
        materialLabel: "MDF 6 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 32,
        tag: "D",
        sandpaperMetersPerPcs: 0.03,
        paintMlPerPcs: 8,
        opMinutes: { op1: 6.0, op2: 0, op3: 1.0, op4: 1.0 },
      },
    ],
  },
  {
    setSku: "SET-CC-B-29",
    setName: "Set Cermin Bulat 29",
    category: "Cermin",
    sizeLabel: "29 cm",
    image: "/atelier-assets/Bulat.png",
    components: [
      {
        componentSku: "CC-B-29",
        componentName: "Frame Cermin Bulat 29",
        role: "Frame",
        materialCode: "MDF-6MM",
        materialLabel: "MDF Rangka 6 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 32,
        tag: "D",
        sandpaperMetersPerPcs: 0.05,
        paintMlPerPcs: 12,
        opMinutes: { op1: 0, op2: 10.0, op3: 1.0, op4: 1.0 },
        compatibleWith: "FJ-EFRA-29",
      },
      {
        componentSku: "FCC-B-29",
        componentName: "Kaca Cermin Bulat 29",
        role: "Kaca",
        materialCode: "KACA-5MM",
        materialLabel: "Kaca 5 mm",
        sheetSpec: "153 × 122 cm",
        piecesPerSheet: 20,
        tag: "D",
        sandpaperMetersPerPcs: 0,
        paintMlPerPcs: 0,
        opMinutes: { op1: 0, op2: 6.0, op3: 0, op4: 0 },
      },
      {
        componentSku: "TCC-B-29",
        componentName: "Tutup Cermin Bulat 29",
        role: "Tutup",
        materialCode: "MDF-3MM",
        materialLabel: "MDF 3 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 32,
        tag: "D",
        sandpaperMetersPerPcs: 0.02,
        paintMlPerPcs: 6,
        opMinutes: { op1: 0, op2: 2.0, op3: 0.5, op4: 0.5 },
      },
    ],
  },
  {
    setSku: "SET-CC-B-35",
    setName: "Set Cermin Bulat 35",
    category: "Cermin",
    sizeLabel: "35 cm",
    image: "/atelier-assets/Bulat.png",
    components: [
      {
        componentSku: "CC-B-35",
        componentName: "Frame Cermin Bulat 35",
        role: "Frame",
        materialCode: "MDF-6MM",
        materialLabel: "MDF Rangka 6 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 18,
        tag: "P",
        sandpaperMetersPerPcs: 0.06,
        paintMlPerPcs: 15,
        opMinutes: { op1: 0, op2: 11.0, op3: 1.2, op4: 1.2 },
      },
      {
        componentSku: "FCC-B-35",
        componentName: "Kaca Cermin Bulat 35",
        role: "Kaca",
        materialCode: "KACA-5MM",
        materialLabel: "Kaca 5 mm",
        sheetSpec: "153 × 122 cm",
        piecesPerSheet: 12,
        tag: "D",
        sandpaperMetersPerPcs: 0,
        paintMlPerPcs: 0,
        opMinutes: { op1: 0, op2: 6.5, op3: 0, op4: 0 },
      },
      {
        componentSku: "TCC-B-35",
        componentName: "Tutup Cermin Bulat 35",
        role: "Tutup",
        materialCode: "MDF-3MM",
        materialLabel: "MDF 3 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 18,
        tag: "P",
        sandpaperMetersPerPcs: 0.02,
        paintMlPerPcs: 7,
        opMinutes: { op1: 0, op2: 2.0, op3: 0.5, op4: 0.5 },
      },
    ],
  },
  {
    setSku: "SET-CC-B-40",
    setName: "Set Cermin Bulat 40",
    category: "Cermin",
    sizeLabel: "40 cm",
    image: "/atelier-assets/Bulat.png",
    components: [
      {
        componentSku: "CC-B-40",
        componentName: "Frame Cermin Bulat 40",
        role: "Frame",
        materialCode: "MDF-6MM",
        materialLabel: "MDF Rangka 6 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 10,
        tag: "P",
        sandpaperMetersPerPcs: 0.07,
        paintMlPerPcs: 18,
        opMinutes: { op1: 0, op2: 12.0, op3: 1.5, op4: 1.5 },
      },
      {
        componentSku: "FCC-B-40",
        componentName: "Kaca Cermin Bulat 40",
        role: "Kaca",
        materialCode: "KACA-5MM",
        materialLabel: "Kaca 5 mm",
        sheetSpec: "153 × 122 cm",
        piecesPerSheet: 6,
        tag: "D",
        sandpaperMetersPerPcs: 0,
        paintMlPerPcs: 0,
        opMinutes: { op1: 0, op2: 7.0, op3: 0, op4: 0 },
      },
      {
        componentSku: "TCC-B-40",
        componentName: "Tutup Cermin Bulat 40",
        role: "Tutup",
        materialCode: "MDF-3MM",
        materialLabel: "MDF 3 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 10,
        tag: "P",
        sandpaperMetersPerPcs: 0.03,
        paintMlPerPcs: 8,
        opMinutes: { op1: 0, op2: 2.5, op3: 0.5, op4: 0.5 },
      },
    ],
  },
  {
    setSku: "SET-CC-B-50",
    setName: "Set Cermin Bulat 50",
    category: "Cermin",
    sizeLabel: "50 cm",
    image: "/atelier-assets/Bulat.png",
    components: [
      {
        componentSku: "CC-B-50",
        componentName: "Frame Cermin Bulat 50",
        role: "Frame",
        materialCode: "MDF-6MM",
        materialLabel: "MDF Rangka 6 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 8,
        tag: "P",
        sandpaperMetersPerPcs: 0.08,
        paintMlPerPcs: 22,
        opMinutes: { op1: 0, op2: 14.0, op3: 1.8, op4: 1.8 },
      },
      {
        componentSku: "FCC-B-50",
        componentName: "Kaca Cermin Bulat 50",
        role: "Kaca",
        materialCode: "KACA-5MM",
        materialLabel: "Kaca 5 mm",
        sheetSpec: "153 × 122 cm",
        piecesPerSheet: 6,
        tag: "D",
        sandpaperMetersPerPcs: 0,
        paintMlPerPcs: 0,
        opMinutes: { op1: 0, op2: 7.5, op3: 0, op4: 0 },
      },
      {
        componentSku: "TCC-B-50",
        componentName: "Tutup Cermin Bulat 50",
        role: "Tutup",
        materialCode: "MDF-3MM",
        materialLabel: "MDF 3 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 8,
        tag: "P",
        sandpaperMetersPerPcs: 0.03,
        paintMlPerPcs: 10,
        opMinutes: { op1: 0, op2: 2.5, op3: 0.5, op4: 0.5 },
      },
    ],
  },
  {
    setSku: "SET-CC-B-60",
    setName: "Set Cermin Bulat 60",
    category: "Cermin",
    sizeLabel: "60 cm",
    image: "/atelier-assets/Bulat.png",
    components: [
      {
        componentSku: "CC-B-60",
        componentName: "Frame Cermin Bulat 60",
        role: "Frame",
        materialCode: "MDF-6MM",
        materialLabel: "MDF Rangka 6 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 8,
        tag: "P",
        sandpaperMetersPerPcs: 0.1,
        paintMlPerPcs: 26,
        opMinutes: { op1: 0, op2: 15.0, op3: 2.0, op4: 2.0 },
      },
      {
        componentSku: "FCC-B-60",
        componentName: "Kaca Cermin Bulat 60",
        role: "Kaca",
        materialCode: "KACA-5MM",
        materialLabel: "Kaca 5 mm",
        sheetSpec: "153 × 122 cm",
        piecesPerSheet: 4,
        tag: "D",
        sandpaperMetersPerPcs: 0,
        paintMlPerPcs: 0,
        opMinutes: { op1: 0, op2: 8.0, op3: 0, op4: 0 },
      },
      {
        componentSku: "TCC-B-60",
        componentName: "Tutup Cermin Bulat 60",
        role: "Tutup",
        materialCode: "MDF-3MM",
        materialLabel: "MDF 3 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 8,
        tag: "P",
        sandpaperMetersPerPcs: 0.04,
        paintMlPerPcs: 12,
        opMinutes: { op1: 0, op2: 3.0, op3: 0.6, op4: 0.6 },
      },
    ],
  },
  {
    setSku: "SET-CC-B-70",
    setName: "Set Cermin Bulat 70",
    category: "Cermin",
    sizeLabel: "70 cm",
    image: "/atelier-assets/Bulat.png",
    components: [
      {
        componentSku: "CC-B-70",
        componentName: "Frame Cermin Bulat 70",
        role: "Frame",
        materialCode: "MDF-6MM",
        materialLabel: "MDF Rangka 6 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 3,
        tag: "P",
        sandpaperMetersPerPcs: 0.12,
        paintMlPerPcs: 32,
        opMinutes: { op1: 0, op2: 18.0, op3: 2.5, op4: 2.5 },
      },
      {
        componentSku: "FCC-B-70",
        componentName: "Kaca Cermin Bulat 70",
        role: "Kaca",
        materialCode: "KACA-5MM",
        materialLabel: "Kaca 5 mm",
        sheetSpec: "153 × 122 cm",
        piecesPerSheet: 2,
        tag: "D",
        sandpaperMetersPerPcs: 0,
        paintMlPerPcs: 0,
        opMinutes: { op1: 0, op2: 9.0, op3: 0, op4: 0 },
      },
      {
        componentSku: "TCC-B-70",
        componentName: "Tutup Cermin Bulat 70",
        role: "Tutup",
        materialCode: "MDF-3MM",
        materialLabel: "MDF 3 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 3,
        tag: "P",
        sandpaperMetersPerPcs: 0.05,
        paintMlPerPcs: 15,
        opMinutes: { op1: 0, op2: 3.0, op3: 0.8, op4: 0.8 },
      },
    ],
  },
  {
    setSku: "SET-CC-O-M",
    setName: "Set Cermin Oval M · 35 × 55",
    category: "Cermin",
    sizeLabel: "35 × 55 cm",
    image: "/atelier-assets/Oval.png",
    components: [
      {
        componentSku: "CC-O-M",
        componentName: "Frame Cermin Oval M",
        role: "Frame",
        materialCode: "MDF-6MM",
        materialLabel: "MDF Rangka 6 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 12,
        tag: "P",
        sandpaperMetersPerPcs: 0.07,
        paintMlPerPcs: 18,
        opMinutes: { op1: 0, op2: 12.0, op3: 1.5, op4: 1.5 },
      },
      {
        componentSku: "FCC-O-M",
        componentName: "Kaca Cermin Oval M",
        role: "Kaca",
        materialCode: "KACA-5MM",
        materialLabel: "Kaca 5 mm",
        sheetSpec: "153 × 122 cm",
        piecesPerSheet: 8,
        tag: "D",
        sandpaperMetersPerPcs: 0,
        paintMlPerPcs: 0,
        opMinutes: { op1: 0, op2: 7.0, op3: 0, op4: 0 },
      },
      {
        componentSku: "TCC-O-M",
        componentName: "Tutup Cermin Oval M",
        role: "Tutup",
        materialCode: "MDF-3MM",
        materialLabel: "MDF 3 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 12,
        tag: "P",
        sandpaperMetersPerPcs: 0.03,
        paintMlPerPcs: 8,
        opMinutes: { op1: 0, op2: 2.5, op3: 0.5, op4: 0.5 },
      },
    ],
  },
  {
    setSku: "SET-CC-O-L",
    setName: "Set Cermin Oval L · 40 × 60",
    category: "Cermin",
    sizeLabel: "40 × 60 cm",
    image: "/atelier-assets/Oval.png",
    components: [
      {
        componentSku: "CC-O-L",
        componentName: "Frame Cermin Oval L",
        role: "Frame",
        materialCode: "MDF-6MM",
        materialLabel: "MDF Rangka 6 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 10,
        tag: "P",
        sandpaperMetersPerPcs: 0.08,
        paintMlPerPcs: 20,
        opMinutes: { op1: 0, op2: 13.0, op3: 1.6, op4: 1.6 },
      },
      {
        componentSku: "FCC-O-L",
        componentName: "Kaca Cermin Oval L",
        role: "Kaca",
        materialCode: "KACA-5MM",
        materialLabel: "Kaca 5 mm",
        sheetSpec: "153 × 122 cm",
        piecesPerSheet: 6,
        tag: "D",
        sandpaperMetersPerPcs: 0,
        paintMlPerPcs: 0,
        opMinutes: { op1: 0, op2: 7.5, op3: 0, op4: 0 },
      },
      {
        componentSku: "TCC-O-L",
        componentName: "Tutup Cermin Oval L",
        role: "Tutup",
        materialCode: "MDF-3MM",
        materialLabel: "MDF 3 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 10,
        tag: "P",
        sandpaperMetersPerPcs: 0.03,
        paintMlPerPcs: 9,
        opMinutes: { op1: 0, op2: 2.5, op3: 0.5, op4: 0.5 },
      },
    ],
  },
  {
    setSku: "SET-CC-A-2939",
    setName: "Set Cermin Arc 29 × 39",
    category: "Cermin",
    sizeLabel: "29 × 39 cm",
    image: "/atelier-assets/ArcS.png",
    components: [
      {
        componentSku: "CC-A-2939",
        componentName: "Frame Cermin Arc 29 × 39",
        role: "Frame",
        materialCode: "MDF-6MM",
        materialLabel: "MDF Rangka 6 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 24,
        tag: "P",
        sandpaperMetersPerPcs: 0.06,
        paintMlPerPcs: 14,
        opMinutes: { op1: 0, op2: 11.0, op3: 1.2, op4: 1.2 },
      },
      {
        componentSku: "FCC-A-2939",
        componentName: "Kaca Cermin Arc 29 × 39",
        role: "Kaca",
        materialCode: "KACA-5MM",
        materialLabel: "Kaca 5 mm",
        sheetSpec: "153 × 122 cm",
        piecesPerSheet: 15,
        tag: "P",
        sandpaperMetersPerPcs: 0,
        paintMlPerPcs: 0,
        opMinutes: { op1: 0, op2: 6.5, op3: 0, op4: 0 },
      },
      {
        componentSku: "TCC-A-2939",
        componentName: "Tutup Cermin Arc 29 × 39",
        role: "Tutup",
        materialCode: "MDF-3MM",
        materialLabel: "MDF 3 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 24,
        tag: "P",
        sandpaperMetersPerPcs: 0.02,
        paintMlPerPcs: 7,
        opMinutes: { op1: 0, op2: 2.0, op3: 0.5, op4: 0.5 },
      },
    ],
  },
  {
    setSku: "SET-CC-A-M",
    setName: "Set Cermin Arc M · 35 × 55",
    category: "Cermin",
    sizeLabel: "35 × 55 cm",
    image: "/atelier-assets/Arc.png",
    components: [
      {
        componentSku: "CC-A-M",
        componentName: "Frame Cermin Arc M",
        role: "Frame",
        materialCode: "MDF-6MM",
        materialLabel: "MDF Rangka 6 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 12,
        tag: "P",
        sandpaperMetersPerPcs: 0.07,
        paintMlPerPcs: 18,
        opMinutes: { op1: 0, op2: 12.0, op3: 1.5, op4: 1.5 },
      },
      {
        componentSku: "FCC-A-M",
        componentName: "Kaca Cermin Arc M",
        role: "Kaca",
        materialCode: "KACA-5MM",
        materialLabel: "Kaca 5 mm",
        sheetSpec: "153 × 122 cm",
        piecesPerSheet: 8,
        tag: "D",
        sandpaperMetersPerPcs: 0,
        paintMlPerPcs: 0,
        opMinutes: { op1: 0, op2: 7.0, op3: 0, op4: 0 },
      },
      {
        componentSku: "TCC-A-M",
        componentName: "Tutup Cermin Arc M",
        role: "Tutup",
        materialCode: "MDF-3MM",
        materialLabel: "MDF 3 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 12,
        tag: "P",
        sandpaperMetersPerPcs: 0.03,
        paintMlPerPcs: 8,
        opMinutes: { op1: 0, op2: 2.5, op3: 0.5, op4: 0.5 },
      },
    ],
  },
  {
    setSku: "SET-CC-A-L",
    setName: "Set Cermin Arc L · 40 × 60",
    category: "Cermin",
    sizeLabel: "40 × 60 cm",
    image: "/atelier-assets/ArcL.png",
    components: [
      {
        componentSku: "CC-A-L",
        componentName: "Frame Cermin Arc L",
        role: "Frame",
        materialCode: "MDF-6MM",
        materialLabel: "MDF Rangka 6 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 10,
        tag: "P",
        sandpaperMetersPerPcs: 0.08,
        paintMlPerPcs: 20,
        opMinutes: { op1: 0, op2: 13.0, op3: 1.6, op4: 1.6 },
      },
      {
        componentSku: "FCC-A-L",
        componentName: "Kaca Cermin Arc L",
        role: "Kaca",
        materialCode: "KACA-5MM",
        materialLabel: "Kaca 5 mm",
        sheetSpec: "153 × 122 cm",
        piecesPerSheet: 6,
        tag: "D",
        sandpaperMetersPerPcs: 0,
        paintMlPerPcs: 0,
        opMinutes: { op1: 0, op2: 7.5, op3: 0, op4: 0 },
      },
      {
        componentSku: "TCC-A-L",
        componentName: "Tutup Cermin Arc L",
        role: "Tutup",
        materialCode: "MDF-3MM",
        materialLabel: "MDF 3 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 10,
        tag: "P",
        sandpaperMetersPerPcs: 0.03,
        paintMlPerPcs: 9,
        opMinutes: { op1: 0, op2: 2.5, op3: 0.5, op4: 0.5 },
      },
    ],
  },
  {
    setSku: "SET-CC-K-29",
    setName: "Set Cermin Kotak 29 × 39",
    category: "Cermin",
    sizeLabel: "29 × 39 cm",
    image: "/atelier-assets/Kotak.png",
    components: [
      {
        componentSku: "CC-K-29",
        componentName: "Frame Cermin Kotak 29 × 39",
        role: "Frame",
        materialCode: "MDF-6MM",
        materialLabel: "MDF Rangka 6 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 24,
        tag: "P",
        sandpaperMetersPerPcs: 0.06,
        paintMlPerPcs: 14,
        opMinutes: { op1: 0, op2: 11.0, op3: 1.2, op4: 1.2 },
      },
      {
        componentSku: "FCC-K-29",
        componentName: "Kaca Cermin Kotak 29 × 39",
        role: "Kaca",
        materialCode: "KACA-5MM",
        materialLabel: "Kaca 5 mm",
        sheetSpec: "153 × 122 cm",
        piecesPerSheet: 15,
        tag: "D",
        sandpaperMetersPerPcs: 0,
        paintMlPerPcs: 0,
        opMinutes: { op1: 0, op2: 6.5, op3: 0, op4: 0 },
      },
      {
        componentSku: "TCC-K-29",
        componentName: "Tutup Cermin Kotak 29 × 39",
        role: "Tutup",
        materialCode: "MDF-3MM",
        materialLabel: "MDF 3 mm",
        sheetSpec: "122 × 244 cm",
        piecesPerSheet: 24,
        tag: "P",
        sandpaperMetersPerPcs: 0.02,
        paintMlPerPcs: 7,
        opMinutes: { op1: 0, op2: 2.0, op3: 0.5, op4: 0.5 },
      },
    ],
  },
];

// 18 Produk & 88 SKU Jual (40 Jam Dinding + 48 Cermin)
export const CATALOG_18_PRODUCTS: CatalogProductSpec[] = [
  {
    sku: "ABS",
    name: "Jam Dinding Abstrak",
    category: "Jam Dinding",
    subType: "Seri SV",
    sizeLabel: "29 cm",
    image: "/atelier-assets/ABS.png",
    setSku: "PJ-N-29",
    sellingPriceMin: 89000,
    sellingPriceMax: 109000,
    status: "Aktif",
    bomComplete: true,
    packingProfile: "Kardus Jam 29 cm · Bubble wrap · Lakban OPP · Stiker identitas",
    variants: [
      { name: "Abstrak 1", sku: "ABS-1" },
      { name: "Abstrak 2", sku: "ABS-2" },
      { name: "Abstrak 5", sku: "ABS-5" },
      { name: "Abstrak 9", sku: "ABS-9" },
    ],
  },
  {
    sku: "KY",
    name: "Jam Dinding Motif Kayu",
    category: "Jam Dinding",
    subType: "Seri SV",
    sizeLabel: "29 cm",
    image: "/atelier-assets/Kayu.png",
    setSku: "PJ-N-29",
    sellingPriceMin: 95000,
    sellingPriceMax: 115000,
    status: "Aktif",
    bomComplete: true,
    packingProfile: "Kardus Jam 29 cm · Bubble wrap · Lakban OPP · Stiker identitas",
    variants: [
      { name: "Kayu 1", sku: "KY-1" },
      { name: "Kayu 2", sku: "KY-2" },
      { name: "Kayu 7", sku: "KY-7" },
      { name: "Kayu 8", sku: "KY-8" },
    ],
  },
  {
    sku: "IWC",
    name: "Jam Dinding Custom Wedding",
    category: "Jam Dinding",
    subType: "Seri SV",
    sizeLabel: "29 cm",
    image: "/atelier-assets/IWC.png",
    setSku: "PJ-N-29",
    sellingPriceMin: 129000,
    sellingPriceMax: 159000,
    status: "Aktif",
    bomComplete: true,
    packingProfile: "Kardus Jam 29 cm · Bubble wrap · Lakban OPP · Stiker identitas",
    variants: [
      { name: "Custom Wedding 1", sku: "IWC-1" },
      { name: "Custom Wedding 2", sku: "IWC-2" },
      { name: "Custom Wedding 3", sku: "IWC-3" },
      { name: "Custom Wedding 4", sku: "IWC-4" },
      { name: "Custom Wedding 5", sku: "IWC-5" },
      { name: "Custom Wedding 6", sku: "IWC-6" },
      { name: "Custom Wedding 7", sku: "IWC-7" },
      { name: "Custom Wedding 8", sku: "IWC-8" },
      { name: "Custom Wedding 9", sku: "IWC-9" },
    ],
  },
  {
    sku: "EFRA",
    name: "Jam Dinding EFRA",
    category: "Jam Dinding",
    subType: "EFRA",
    sizeLabel: "29 cm",
    image: "/atelier-assets/Studio.png",
    setSku: "SET-J-EFRA-29",
    sellingPriceMin: 165000,
    sellingPriceMax: 200000,
    status: "Aktif",
    bomComplete: true,
    packingProfile: "Kardus Jam EFRA 29 cm · Bubble wrap · Lakban OPP · Stiker identitas",
    variants: [
      { name: "Abstrak 1", sku: "EFRA-ABS-1" },
      { name: "Clay", sku: "EFRA-CLY" },
      { name: "Kayu 1", sku: "EFRA-KY-1" },
      { name: "Kayu 2", sku: "EFRA-KY-2" },
      { name: "Kayu 7", sku: "EFRA-KY-7" },
      { name: "Kids", sku: "EFRA-KDS" },
      { name: "Kuning", sku: "EFRA-KN" },
      { name: "Pink", sku: "EFRA-PK" },
      { name: "Putih Abu", sku: "EFRA-PTAB" },
      { name: "Putih Hitam 1", sku: "EFRA-PTHT-1" },
      { name: "Putih Hitam 2", sku: "EFRA-PTHT-2" },
      { name: "Putih Kuning", sku: "EFRA-PTKN" },
      { name: "Putih", sku: "EFRA-PT" },
      { name: "Tambahan Tali", sku: "EFRA-TALI" },
      { name: "Custom Logo", sku: "EFRA-CST" },
    ],
  },
  {
    sku: "JK-29",
    name: "Jam Kotak 29 × 29 cm",
    category: "Jam Dinding",
    subType: "Kotak",
    sizeLabel: "29 × 29 cm",
    image: "/atelier-assets/Kotak29.png",
    setSku: "SET-J-K-29",
    sellingPriceMin: 155000,
    sellingPriceMax: 175000,
    status: "Aktif",
    bomComplete: true,
    packingProfile: "Kardus Jam Kotak 29 · Bubble wrap · Lakban OPP · Stiker identitas",
    variants: [
      { name: "Hitam", sku: "JK-29-HT" },
      { name: "Putih", sku: "JK-29-PT" },
      { name: "Cokelat", sku: "JK-29-CK" },
      { name: "Cokelat 2", sku: "JK-29-CK2" },
    ],
  },
  {
    sku: "JPP-2938",
    name: "Jam Persegi Panjang 29 × 38 cm",
    category: "Jam Dinding",
    subType: "Persegi Panjang",
    sizeLabel: "29 × 38 cm",
    image: "/atelier-assets/Persegi.png",
    setSku: "SET-J-PP-2938",
    sellingPriceMin: null,
    sellingPriceMax: null,
    status: "Menunggu harga jual",
    bomComplete: true,
    packingProfile: "Kardus Jam 29 × 38 · Bubble wrap · Lakban OPP · Stiker identitas",
    variants: [
      { name: "Hitam", sku: "JPP-2938-HT" },
      { name: "Putih", sku: "JPP-2938-PT" },
      { name: "Cokelat", sku: "JPP-2938-CK" },
      { name: "Cokelat 2", sku: "JPP-2938-CK2" },
    ],
  },
  ...[
    { sku: "CC-B-29", name: "Cermin Bulat 29 cm", size: "29 cm", img: "/atelier-assets/Bulat.png", min: 109900, max: 127900, sub: "Cermin Bulat" },
    { sku: "CC-B-35", name: "Cermin Bulat 35 cm", size: "35 cm", img: "/atelier-assets/Bulat.png", min: 133225, max: 172800, sub: "Cermin Bulat" },
    { sku: "CC-B-40", name: "Cermin Bulat 40 cm", size: "40 cm", img: "/atelier-assets/Bulat.png", min: 154733, max: 182800, sub: "Cermin Bulat" },
    { sku: "CC-B-50", name: "Cermin Bulat 50 cm", size: "50 cm", img: "/atelier-assets/Bulat.png", min: 279900, max: 307500, sub: "Cermin Bulat" },
    { sku: "CC-B-60", name: "Cermin Bulat 60 cm", size: "60 cm", img: "/atelier-assets/Bulat.png", min: 339900, max: 357900, sub: "Cermin Bulat" },
    { sku: "CC-B-70", name: "Cermin Bulat 70 cm", size: "70 cm", img: "/atelier-assets/Bulat.png", min: 404900, max: 422900, sub: "Cermin Bulat" },
    { sku: "CC-O-M", name: "Cermin Oval M (35 × 55 cm)", size: "35 × 55 cm", img: "/atelier-assets/Oval.png", min: 189000, max: 215000, sub: "Cermin Oval" },
    { sku: "CC-O-L", name: "Cermin Oval L (40 × 60 cm)", size: "40 × 60 cm", img: "/atelier-assets/Oval.png", min: 229000, max: 259000, sub: "Cermin Oval" },
    { sku: "CC-A-2939", name: "Cermin Arc 29 × 39 cm", size: "29 × 39 cm", img: "/atelier-assets/ArcS.png", min: 169000, max: 195000, sub: "Cermin Arc" },
    { sku: "CC-A-M", name: "Cermin Arc M (35 × 55 cm)", size: "35 × 55 cm", img: "/atelier-assets/Arc.png", min: 224900, max: 248900, sub: "Cermin Arc" },
    { sku: "CC-A-L", name: "Cermin Arc L (40 × 60 cm)", size: "40 × 60 cm", img: "/atelier-assets/ArcL.png", min: 248900, max: 279900, sub: "Cermin Arc" },
    { sku: "CC-K-2939", name: "Cermin Kotak 29 × 39 cm", size: "29 × 39 cm", img: "/atelier-assets/Kotak.png", min: 169000, max: 195000, sub: "Cermin Kotak" },
  ].map<CatalogProductSpec>((c) => ({
    sku: c.sku,
    name: c.name,
    category: "Cermin",
    subType: c.sub,
    sizeLabel: c.size,
    image: c.img,
    setSku: c.sku === "CC-K-2939" ? "SET-CC-K-29" : `SET-${c.sku}`,
    sellingPriceMin: c.min,
    sellingPriceMax: c.max,
    status: "Aktif",
    bomComplete: true,
    packingProfile: `Kardus ${c.name} · Bubble wrap · Lakban OPP · Stiker identitas`,
    variants: [
      { name: "Cokelat", sku: `${c.sku}-CK` },
      { name: "Putih", sku: `${c.sku}-PT` },
      { name: "Hitam", sku: `${c.sku}-HT` },
      { name: "Custom", sku: `${c.sku}-CST` },
    ],
  })),
];

export interface MaterialCheckGroup {
  key: string;
  materialLabel: string;
  sheetSpec: string;
  unit: "lembar" | "m" | "ml";
  rawNeeded: number;
  withBuffer: number;
  preparedQty: number;
  stockAvailable: number;
  sufficient: boolean;
  breakdown: Array<{
    componentSku: string;
    componentName: string;
    targetQty: number;
    ratioLabel: string;
    needed: number;
  }>;
}

/**
 * Compute material requirements for Lini 1 STP from component target quantities,
 * following "BOM Pemakaian Bahan per Pcs untuk STP Lini 1":
 * - Exact fraction 1/N per pcs for sheets (MDF / Kaca)
 * - Sum fractions per material+spec group first, then apply optional 5% buffer and ceil ONCE per group
 * - Sandpaper (m) and Paint (ml) remain exact decimal without sheet rounding
 */
export function calculateLini1MaterialCheck(
  targetsByComponentSku: Record<string, number>,
  stockByMaterialKey: Record<string, number>,
  includeWasteBuffer5Pct: boolean
): MaterialCheckGroup[] {
  const groups = new Map<string, MaterialCheckGroup>();

  const ensureGroup = (
    key: string,
    materialLabel: string,
    sheetSpec: string,
    unit: "lembar" | "m" | "ml",
    defaultStock: number
  ) => {
    let g = groups.get(key);
    if (!g) {
      g = {
        key,
        materialLabel,
        sheetSpec,
        unit,
        rawNeeded: 0,
        withBuffer: 0,
        preparedQty: 0,
        stockAvailable: stockByMaterialKey[key] ?? defaultStock,
        sufficient: true,
        breakdown: [],
      };
      groups.set(key, g);
    }
    return g;
  };

  for (const setSpec of LINI1_SET_SPECS) {
    for (const comp of setSpec.components) {
      const qty = Math.max(0, Number(targetsByComponentSku[comp.componentSku]) || 0);
      if (qty <= 0) continue;

      // 1. Sheet material (MDF / Kaca)
      const sheetGroup = ensureGroup(
        comp.materialCode,
        comp.materialLabel,
        comp.sheetSpec,
        "lembar",
        comp.materialCode === "KACA-5MM" ? 15 : 36
      );
      const exactSheets = qty / comp.piecesPerSheet;
      sheetGroup.rawNeeded += exactSheets;
      sheetGroup.breakdown.push({
        componentSku: comp.componentSku,
        componentName: comp.componentName,
        targetQty: qty,
        ratioLabel: `1/${comp.piecesPerSheet} lbr/pcs`,
        needed: exactSheets,
      });

      // 2. Amplas (m)
      if (comp.sandpaperMetersPerPcs > 0) {
        const ampGroup = ensureGroup(
          "AMPLAS-ROL",
          "Amplas Rol (Grit 180/240)",
          "Meter lari",
          "m",
          250
        );
        const meters = qty * comp.sandpaperMetersPerPcs;
        ampGroup.rawNeeded += meters;
        ampGroup.breakdown.push({
          componentSku: comp.componentSku,
          componentName: comp.componentName,
          targetQty: qty,
          ratioLabel: `${comp.sandpaperMetersPerPcs} m/pcs`,
          needed: meters,
        });
      }

      // 3. Cat (ml)
      if (comp.paintMlPerPcs > 0) {
        const catGroup = ensureGroup(
          "CAT-FINISHING",
          "Cat Kayu Finishing",
          "Mililiter",
          "ml",
          18000
        );
        const ml = qty * comp.paintMlPerPcs;
        catGroup.rawNeeded += ml;
        catGroup.breakdown.push({
          componentSku: comp.componentSku,
          componentName: comp.componentName,
          targetQty: qty,
          ratioLabel: `${comp.paintMlPerPcs} ml/pcs`,
          needed: ml,
        });
      }
    }
  }

  return Array.from(groups.values()).map((g) => {
    const mult = g.unit === "lembar" && includeWasteBuffer5Pct ? 1.05 : 1;
    const withBuffer = g.rawNeeded * mult;
    const preparedQty =
      g.unit === "lembar" ? Math.ceil(withBuffer) : Number(withBuffer.toFixed(2));
    return {
      ...g,
      withBuffer,
      preparedQty,
      sufficient: g.stockAvailable >= preparedQty,
    };
  });
}
