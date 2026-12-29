import {
  PrismaClient,
  Role,
  SalesChannel,
  OrderStatus,
  StpL1Status,
  StpL2Batch,
  StpL2Status,
  QcResult,
  PackingStatus,
  ProcurementStatus,
  PoStatus,
  TransactionType,
  BillStatus,
  EmployeeType,
  AttendanceStatus,
  PayrollStatus,
  MaterialCategory,
} from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Interiyours Studio ERP database...");

  // 1. Users (6 Roles)
  const usersData = [
    {
      email: "ops@interiyours.id",
      name: "Rina Kartika",
      passwordHash: "demo123",
      role: Role.ADMIN_OPERASIONAL,
      avatarInitials: "RK",
    },
    {
      email: "finance@interiyours.id",
      name: "Dian Pratiwi",
      passwordHash: "demo123",
      role: Role.ADMIN_KEUANGAN,
      avatarInitials: "DP",
    },
    {
      email: "lini1@interiyours.id",
      name: "Budi Santoso",
      passwordHash: "demo123",
      role: Role.KOORDINATOR_LINI_1,
      avatarInitials: "BS",
    },
    {
      email: "lini2@interiyours.id",
      name: "Agus Wijaya",
      passwordHash: "demo123",
      role: Role.KOORDINATOR_LINI_2,
      avatarInitials: "AW",
    },
    {
      email: "packing@interiyours.id",
      name: "Siti Rahayu",
      passwordHash: "demo123",
      role: Role.PACKING,
      avatarInitials: "SR",
    },
    {
      email: "owner@interiyours.id",
      name: "Hendra Kusuma",
      passwordHash: "demo123",
      role: Role.OWNER,
      avatarInitials: "HK",
    },
  ];

  const users: Record<string, { id: string; name: string }> = {};
  for (const u of usersData) {
    const rec = await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role, avatarInitials: u.avatarInitials },
      create: u,
    });
    users[u.role] = { id: rec.id, name: rec.name };
  }

  // 2. Materials (Real Interiyours SKUs & Point System: 1 pt = 30x30 cm + PK-BUSA-SDT)
  const materialsData = [
    {
      sku: "BB-MDF-H-06",
      name: "MDF Hijau 6 mm (122 x 244 cm)",
      category: MaterialCategory.BAHAN_BAKU_L1,
      unit: "Lembar",
      stock: 42,
      minStock: 15,
      pointsPerUnit: 32,
      unitCost: 115000,
      supplierName: "CV Kayu Makmur Bandung",
    },
    {
      sku: "BB-MDF-H-03",
      name: "MDF Hijau 3 mm (122 x 244 cm)",
      category: MaterialCategory.BAHAN_BAKU_L1,
      unit: "Lembar",
      stock: 36,
      minStock: 15,
      pointsPerUnit: 32,
      unitCost: 70000,
      supplierName: "CV Kayu Makmur Bandung",
    },
    {
      sku: "BB-KACA-05",
      name: "Kaca Cermin 5 mm (153 x 122 cm)",
      category: MaterialCategory.BAHAN_BAKU_L1,
      unit: "Lembar",
      stock: 11,
      minStock: 12,
      pointsPerUnit: 20,
      unitCost: 200000,
      supplierName: "UD Cermin Jaya Abadi",
    },
    {
      sku: "BB-LEM",
      name: "Lem Fox Kaleng 2,5 kg",
      category: MaterialCategory.BAHAN_PENOLONG_L1,
      unit: "Kaleng",
      stock: 14,
      minStock: 6,
      pointsPerUnit: 250,
      unitCost: 85000,
      supplierName: "Toko Bangunan Mitra",
    },
    {
      sku: "BB-AMPLAS",
      name: "Amplas Rol 50 m (Grit 180/240)",
      category: MaterialCategory.BAHAN_PENOLONG_L1,
      unit: "Rol",
      stock: 5,
      minStock: 3,
      pointsPerUnit: 500,
      unitCost: 145000,
      supplierName: "Toko Bangunan Mitra",
    },
    {
      sku: "BB-CAT-HT",
      name: "Cat Kayu Hitam 1 Liter",
      category: MaterialCategory.BAHAN_PENOLONG_L1,
      unit: "Kaleng",
      stock: 18,
      minStock: 8,
      pointsPerUnit: 100,
      unitCost: 72000,
      supplierName: "CV Warna Lestari",
    },
    {
      sku: "BB-CAT-FR",
      name: "Cat Frame Natural/Putih 1 Liter",
      category: MaterialCategory.BAHAN_PENOLONG_L1,
      unit: "Kaleng",
      stock: 7,
      minStock: 8,
      pointsPerUnit: 100,
      unitCost: 78000,
      supplierName: "CV Warna Lestari",
    },
    {
      sku: "BB-MESIN-SWEEP",
      name: "Mesin Jam Sweep Silent",
      category: MaterialCategory.BAHAN_PERAKITAN_L2,
      unit: "pcs",
      stock: 210,
      minStock: 80,
      pointsPerUnit: 1,
      unitCost: 11500,
      supplierName: "PT Horologi Nusantara",
    },
    {
      sku: "BB-JARUM-STD",
      name: "Set Jarum Jam Standar (Hitam/Putih)",
      category: MaterialCategory.BAHAN_PERAKITAN_L2,
      unit: "set",
      stock: 240,
      minStock: 100,
      pointsPerUnit: 1,
      unitCost: 2200,
      supplierName: "PT Horologi Nusantara",
    },
    {
      sku: "BB-GANTUNG-STD",
      name: "Gantungan Besi Belakang",
      category: MaterialCategory.BAHAN_PERAKITAN_L2,
      unit: "pcs",
      stock: 320,
      minStock: 100,
      pointsPerUnit: 1,
      unitCost: 1200,
      supplierName: "Toko Bangunan Mitra",
    },
    {
      sku: "PK-DUS-30",
      name: "Kardus Packing 32 x 32 x 6 cm",
      category: MaterialCategory.BAHAN_PACKING,
      unit: "pcs",
      stock: 165,
      minStock: 80,
      pointsPerUnit: 1,
      unitCost: 4800,
      supplierName: "CV Kemasan Prima",
    },
    {
      sku: "PK-BUBBLE-125",
      name: "Bubble Wrap Rol 125 cm x 50 m",
      category: MaterialCategory.BAHAN_PACKING,
      unit: "Rol",
      stock: 4,
      minStock: 5,
      pointsPerUnit: 100,
      unitLengthMeters: 50,
      unitCost: 165000,
      supplierName: "CV Kemasan Prima",
    },
    {
      sku: "PK-BUSA-SDT",
      name: "Busa Pelindung Sudut",
      category: MaterialCategory.BAHAN_PACKING,
      unit: "pcs",
      stock: 80,
      minStock: 30,
      pointsPerUnit: 1,
      unitCost: 1500,
      supplierName: "CV Kemasan Prima",
    },
  ];

  const materials: Record<string, string> = {};
  for (const m of materialsData) {
    const rec = await prisma.material.upsert({
      where: { sku: m.sku },
      update: m,
      create: m,
    });
    materials[m.sku] = rec.id;
  }

  // 2b. Semi-Finished Stock (Lini 1 QC Output -> Lini 2 Consumption)
  const semiFinishedData = [
    { componentSku: "PJ-N-29", componentName: "Plate Jam Normal Ø 29 cm", operatorStage: 1, stock: 64, minStock: 20, unitCost: 5594 },
    { componentSku: "FJ-EFRA-29", componentName: "Frame EFRA Ø 29 cm", operatorStage: 1, stock: 38, minStock: 15, unitCost: 7594 },
    { componentSku: "TJ-EFRA-29", componentName: "Tutup EFRA Ø 29 cm", operatorStage: 1, stock: 48, minStock: 15, unitCost: 3188 },
    { componentSku: "FJ-K-29", componentName: "Frame Jam Kotak 29x29", operatorStage: 1, stock: 22, minStock: 10, unitCost: 8576 },
    { componentSku: "TJ-K-29", componentName: "Tutup Jam Kotak 29x29", operatorStage: 1, stock: 24, minStock: 10, unitCost: 3188 },
    { componentSku: "FJ-PP-2938", componentName: "Frame Jam 29x38", operatorStage: 1, stock: 16, minStock: 10, unitCost: 9286 },
    { componentSku: "TJ-PP-2938", componentName: "Tutup Jam 29x38", operatorStage: 1, stock: 18, minStock: 10, unitCost: 3917 },
    { componentSku: "CC-B-40", componentName: "Frame Kaca Bulat 40", operatorStage: 2, stock: 18, minStock: 10, unitCost: 10957 },
    { componentSku: "FCC-B-40", componentName: "Kaca Bulat 40", operatorStage: 2, stock: 16, minStock: 10, unitCost: 35333 },
    { componentSku: "TCC-B-40", componentName: "Tutup Frame Bulat 40", operatorStage: 2, stock: 20, minStock: 10, unitCost: 8000 },
    { componentSku: "CC-B-50", componentName: "Frame Kaca Bulat 50", operatorStage: 2, stock: 10, minStock: 8, unitCost: 12196 },
    { componentSku: "CC-O-M", componentName: "Frame Kaca Oval M (35x55)", operatorStage: 2, stock: 12, minStock: 8, unitCost: 11915 },
  ];

  for (const sf of semiFinishedData) {
    await prisma.semiFinishedStock.upsert({
      where: { componentSku: sf.componentSku },
      update: sf,
      create: sf,
    });
  }

  // 3. Products (All 11 Real Interiyours SKUs)
  const productsData = [
    { sku: "ABS-1", name: "Jam Dinding Abstrak 1", category: "Jam Dinding", type: "SV", size: "Ø 29 cm", color: "Abstrak 1", sellingPrice: 68703, hppEstimate: 28500, stockReady: 24, minStock: 10 },
    { sku: "KY-1", name: "Jam Dinding Motif Kayu 1", category: "Jam Dinding", type: "SV", size: "Ø 29 cm", color: "Kayu 1", sellingPrice: 69000, hppEstimate: 28500, stockReady: 18, minStock: 10 },
    { sku: "IWC-1", name: "Interiyours Custom Wedding 1", category: "Jam Dinding", type: "SV", size: "Ø 29 cm", color: "Custom", sellingPrice: 81900, hppEstimate: 31000, stockReady: 8, minStock: 5 },
    { sku: "EFRA-ABS-1", name: "Frame Jam EFRA Abstrak 1", category: "Jam Dinding", type: "EFRA", size: "Ø 29 cm", color: "ABS 1", sellingPrice: 104900, hppEstimate: 44800, stockReady: 15, minStock: 10 },
    { sku: "EFRA-PT", name: "Frame Jam EFRA Putih", category: "Jam Dinding", type: "EFRA", size: "Ø 29 cm", color: "Putih", sellingPrice: 104900, hppEstimate: 44800, stockReady: 6, minStock: 10 },
    { sku: "EFRA-TALI", name: "Frame Jam EFRA Tambahan Tali", category: "Jam Dinding", type: "EFRA", size: "Ø 29 cm", color: "Putih", sellingPrice: 124400, hppEstimate: 51200, stockReady: 9, minStock: 5 },
    { sku: "JK-29-HT", name: "Jam Kotak Hitam 29x29", category: "Jam Dinding", type: "Kotak", size: "29 x 29 cm", color: "Hitam", sellingPrice: 104000, hppEstimate: 46200, stockReady: 12, minStock: 8 },
    { sku: "JPP-2938-CK", name: "Jam Persegi Panjang Cokelat 29x38", category: "Jam Dinding", type: "Persegi Panjang", size: "29 x 38 cm", color: "Cokelat", sellingPrice: 107900, hppEstimate: 48900, stockReady: 7, minStock: 8 },
    { sku: "CC-B-40-HT", name: "Cermin Bulat Ø 40 cm Hitam", category: "Cermin", type: "Bulat", size: "Ø 40 cm", color: "Hitam", sellingPrice: 169000, hppEstimate: 78500, stockReady: 10, minStock: 6 },
    { sku: "CC-B-50-NT", name: "Cermin Bulat Ø 50 cm Natural", category: "Cermin", type: "Bulat", size: "Ø 50 cm", color: "Natural", sellingPrice: 219000, hppEstimate: 94200, stockReady: 4, minStock: 6 },
    { sku: "CC-O-M-HT", name: "Cermin Oval M (35x55 cm) Hitam", category: "Cermin", type: "Oval", size: "35 x 55 cm", color: "Hitam", sellingPrice: 189000, hppEstimate: 82400, stockReady: 5, minStock: 5 },
  ];

  const products: Record<string, { id: string; sellingPrice: number; name: string }> = {};
  for (const p of productsData) {
    const rec = await prisma.product.upsert({
      where: { sku: p.sku },
      update: p,
      create: p,
    });
    products[p.sku] = { id: rec.id, sellingPrice: rec.sellingPrice, name: rec.name };
  }

  // 4. BOM Items for ALL 11 Products (Covering all 4 Lini 1 Operator stages + Lini 2 Assembly)
  await prisma.bomItem.deleteMany({});
  const svClocks = ["ABS-1", "KY-1", "IWC-1"];
  const efraClocks = ["EFRA-ABS-1", "EFRA-PT", "EFRA-TALI"];

  const bomRows: Array<{
    productId: string;
    materialId: string;
    componentSku: string;
    componentName: string;
    pointsRequired: number;
    qtyPerUnit: number;
    stage: number;
    wagePerPcs: number;
    minutesPerPcs: number;
  }> = [];

  for (const sku of svClocks) {
    bomRows.push(
      { productId: products[sku].id, materialId: materials["BB-MDF-H-06"], componentSku: "PJ-N-29", componentName: "Plate Jam Normal Ø 29 cm", pointsRequired: 1.0, qtyPerUnit: 1, stage: 1, wagePerPcs: 2000, minutesPerPcs: 6.0 },
      { productId: products[sku].id, materialId: materials["BB-CAT-HT"], componentSku: "FIN-CAT-PJ29", componentName: "Cat Hitam Plate Ø 29 cm", pointsRequired: 1.0, qtyPerUnit: 1, stage: 4, wagePerPcs: 1000, minutesPerPcs: 3.0 },
      { productId: products[sku].id, materialId: materials["BB-MESIN-SWEEP"], componentSku: "BB-MESIN-SWEEP", componentName: "Mesin Jam Sweep Silent", pointsRequired: 1.0, qtyPerUnit: 1, stage: 5, wagePerPcs: 1500, minutesPerPcs: 4.0 },
      { productId: products[sku].id, materialId: materials["BB-JARUM-STD"], componentSku: "BB-JARUM-STD", componentName: "Set Jarum Jam Standar", pointsRequired: 1.0, qtyPerUnit: 1, stage: 5, wagePerPcs: 500, minutesPerPcs: 1.5 }
    );
  }

  for (const sku of efraClocks) {
    bomRows.push(
      { productId: products[sku].id, materialId: materials["BB-MDF-H-06"], componentSku: "FJ-EFRA-29", componentName: "Frame EFRA Ø 29 cm", pointsRequired: 1.0, qtyPerUnit: 1, stage: 1, wagePerPcs: 2000, minutesPerPcs: 4.5 },
      { productId: products[sku].id, materialId: materials["BB-MDF-H-03"], componentSku: "TJ-EFRA-29", componentName: "Tutup EFRA Ø 29 cm", pointsRequired: 1.0, qtyPerUnit: 1, stage: 1, wagePerPcs: 1000, minutesPerPcs: 3.0 },
      { productId: products[sku].id, materialId: materials["BB-LEM"], componentSku: "LEM-EFRA-29", componentName: "Lem Fox Frame EFRA", pointsRequired: 1.0, qtyPerUnit: 1, stage: 3, wagePerPcs: 500, minutesPerPcs: 2.0 },
      { productId: products[sku].id, materialId: materials["BB-AMPLAS"], componentSku: "AMP-EFRA-29", componentName: "Amplas Frame EFRA (1 pt/hari/operator)", pointsRequired: 1.0, qtyPerUnit: 1, stage: 3, wagePerPcs: 500, minutesPerPcs: 2.0 },
      { productId: products[sku].id, materialId: materials["BB-CAT-HT"], componentSku: "CAT-TJ-EFRA-29", componentName: "Cat Hitam Tutup EFRA", pointsRequired: 1.0, qtyPerUnit: 1, stage: 4, wagePerPcs: 500, minutesPerPcs: 2.0 },
      { productId: products[sku].id, materialId: materials["BB-CAT-FR"], componentSku: "CAT-EFRA-29", componentName: "Cat Finishing Frame EFRA", pointsRequired: 1.0, qtyPerUnit: 1, stage: 4, wagePerPcs: 500, minutesPerPcs: 2.0 },
      { productId: products[sku].id, materialId: materials["BB-MESIN-SWEEP"], componentSku: "BB-MESIN-SWEEP", componentName: "Mesin Jam Sweep Silent", pointsRequired: 1.0, qtyPerUnit: 1, stage: 5, wagePerPcs: 1500, minutesPerPcs: 4.0 }
    );
  }

  // JK-29-HT
  bomRows.push(
    { productId: products["JK-29-HT"].id, materialId: materials["BB-MDF-H-06"], componentSku: "FJ-K-29", componentName: "Frame Jam Kotak 29x29", pointsRequired: 1.27, qtyPerUnit: 1, stage: 1, wagePerPcs: 2000, minutesPerPcs: 4.5 },
    { productId: products["JK-29-HT"].id, materialId: materials["BB-MDF-H-03"], componentSku: "TJ-K-29", componentName: "Tutup Jam Kotak 29x29", pointsRequired: 1.0, qtyPerUnit: 1, stage: 1, wagePerPcs: 1000, minutesPerPcs: 3.0 },
    { productId: products["JK-29-HT"].id, materialId: materials["BB-LEM"], componentSku: "LEM-JK-29", componentName: "Lem Fox Jam Kotak 29x29", pointsRequired: 1.27, qtyPerUnit: 1, stage: 3, wagePerPcs: 500, minutesPerPcs: 2.0 },
    { productId: products["JK-29-HT"].id, materialId: materials["BB-AMPLAS"], componentSku: "AMP-JK-29", componentName: "Amplas Jam Kotak (1 pt/hari/operator)", pointsRequired: 1.0, qtyPerUnit: 1, stage: 3, wagePerPcs: 500, minutesPerPcs: 2.0 },
    { productId: products["JK-29-HT"].id, materialId: materials["BB-CAT-HT"], componentSku: "CAT-JK-29", componentName: "Cat Hitam Jam Kotak", pointsRequired: 1.27, qtyPerUnit: 1, stage: 4, wagePerPcs: 1000, minutesPerPcs: 4.0 },
    { productId: products["JK-29-HT"].id, materialId: materials["BB-MESIN-SWEEP"], componentSku: "BB-MESIN-SWEEP", componentName: "Mesin Jam Sweep Silent", pointsRequired: 1.0, qtyPerUnit: 1, stage: 5, wagePerPcs: 1500, minutesPerPcs: 4.0 }
  );

  // JPP-2938-CK
  bomRows.push(
    { productId: products["JPP-2938-CK"].id, materialId: materials["BB-MDF-H-06"], componentSku: "FJ-PP-2938", componentName: "Frame Jam 29x38", pointsRequired: 1.47, qtyPerUnit: 1, stage: 1, wagePerPcs: 2000, minutesPerPcs: 4.5 },
    { productId: products["JPP-2938-CK"].id, materialId: materials["BB-MDF-H-03"], componentSku: "TJ-PP-2938", componentName: "Tutup Jam 29x38", pointsRequired: 1.33, qtyPerUnit: 1, stage: 1, wagePerPcs: 1000, minutesPerPcs: 3.0 },
    { productId: products["JPP-2938-CK"].id, materialId: materials["BB-LEM"], componentSku: "LEM-JPP-2938", componentName: "Lem Fox Jam 29x38", pointsRequired: 1.47, qtyPerUnit: 1, stage: 3, wagePerPcs: 500, minutesPerPcs: 2.0 },
    { productId: products["JPP-2938-CK"].id, materialId: materials["BB-AMPLAS"], componentSku: "AMP-JPP-2938", componentName: "Amplas Jam 29x38 (1 pt/hari/operator)", pointsRequired: 1.0, qtyPerUnit: 1, stage: 3, wagePerPcs: 500, minutesPerPcs: 2.5 },
    { productId: products["JPP-2938-CK"].id, materialId: materials["BB-CAT-HT"], componentSku: "CAT-TJ-JPP-2938", componentName: "Cat Hitam Tutup 29x38", pointsRequired: 1.3, qtyPerUnit: 1, stage: 4, wagePerPcs: 500, minutesPerPcs: 2.0 },
    { productId: products["JPP-2938-CK"].id, materialId: materials["BB-CAT-FR"], componentSku: "CAT-JPP-2938", componentName: "Cat Cokelat Jam 29x38", pointsRequired: 1.47, qtyPerUnit: 1, stage: 4, wagePerPcs: 500, minutesPerPcs: 2.5 },
    { productId: products["JPP-2938-CK"].id, materialId: materials["BB-MESIN-SWEEP"], componentSku: "BB-MESIN-SWEEP", componentName: "Mesin Jam Sweep Silent", pointsRequired: 1.0, qtyPerUnit: 1, stage: 5, wagePerPcs: 1500, minutesPerPcs: 4.0 }
  );

  // CC-B-40-HT
  bomRows.push(
    { productId: products["CC-B-40-HT"].id, materialId: materials["BB-MDF-H-06"], componentSku: "CC-B-40", componentName: "Frame Kaca Bulat 40", pointsRequired: 1.38, qtyPerUnit: 1, stage: 2, wagePerPcs: 4000, minutesPerPcs: 9.0 },
    { productId: products["CC-B-40-HT"].id, materialId: materials["BB-KACA-05"], componentSku: "FCC-B-40", componentName: "Kaca Bulat 40", pointsRequired: 3.33, qtyPerUnit: 1, stage: 2, wagePerPcs: 2000, minutesPerPcs: 6.0 },
    { productId: products["CC-B-40-HT"].id, materialId: materials["BB-MDF-H-03"], componentSku: "TCC-B-40", componentName: "Tutup Frame Bulat 40", pointsRequired: 3.2, qtyPerUnit: 1, stage: 2, wagePerPcs: 1000, minutesPerPcs: 3.0 },
    { productId: products["CC-B-40-HT"].id, materialId: materials["BB-LEM"], componentSku: "LEM-CC-B40", componentName: "Lem Fox Cermin 40", pointsRequired: 1.38, qtyPerUnit: 1, stage: 3, wagePerPcs: 500, minutesPerPcs: 2.5 },
    { productId: products["CC-B-40-HT"].id, materialId: materials["BB-AMPLAS"], componentSku: "AMP-CC-B40", componentName: "Amplas Cermin 40 (1 pt/hari/operator)", pointsRequired: 1.0, qtyPerUnit: 1, stage: 3, wagePerPcs: 500, minutesPerPcs: 2.5 },
    { productId: products["CC-B-40-HT"].id, materialId: materials["BB-CAT-HT"], componentSku: "CAT-CC-B40", componentName: "Cat Hitam Cermin 40", pointsRequired: 1.38, qtyPerUnit: 1, stage: 4, wagePerPcs: 1000, minutesPerPcs: 5.0 },
    { productId: products["CC-B-40-HT"].id, materialId: materials["BB-GANTUNG-STD"], componentSku: "BB-GANTUNG-STD", componentName: "Gantungan Besi Belakang", pointsRequired: 1.0, qtyPerUnit: 1, stage: 5, wagePerPcs: 1000, minutesPerPcs: 2.0 }
  );

  // CC-B-50-NT
  bomRows.push(
    { productId: products["CC-B-50-NT"].id, materialId: materials["BB-MDF-H-06"], componentSku: "CC-B-50", componentName: "Frame Kaca Bulat 50", pointsRequired: 1.72, qtyPerUnit: 1, stage: 2, wagePerPcs: 4000, minutesPerPcs: 9.0 },
    { productId: products["CC-B-50-NT"].id, materialId: materials["BB-KACA-05"], componentSku: "FCC-B-50", componentName: "Kaca Bulat 50", pointsRequired: 3.33, qtyPerUnit: 1, stage: 2, wagePerPcs: 2000, minutesPerPcs: 6.0 },
    { productId: products["CC-B-50-NT"].id, materialId: materials["BB-AMPLAS"], componentSku: "AMP-CC-B50", componentName: "Amplas & Lem Cermin 50", pointsRequired: 1.72, qtyPerUnit: 1, stage: 3, wagePerPcs: 1000, minutesPerPcs: 5.5 },
    { productId: products["CC-B-50-NT"].id, materialId: materials["BB-CAT-FR"], componentSku: "CAT-CC-B50", componentName: "Cat Natural Cermin 50", pointsRequired: 1.72, qtyPerUnit: 1, stage: 4, wagePerPcs: 1000, minutesPerPcs: 5.5 },
    { productId: products["CC-B-50-NT"].id, materialId: materials["BB-GANTUNG-STD"], componentSku: "BB-GANTUNG-STD", componentName: "Gantungan Besi Belakang", pointsRequired: 1.0, qtyPerUnit: 1, stage: 5, wagePerPcs: 1000, minutesPerPcs: 2.0 }
  );

  // CC-O-M-HT
  bomRows.push(
    { productId: products["CC-O-M-HT"].id, materialId: materials["BB-MDF-H-06"], componentSku: "CC-O-M", componentName: "Frame Kaca Oval M (35x55)", pointsRequired: 1.65, qtyPerUnit: 1, stage: 2, wagePerPcs: 4000, minutesPerPcs: 9.0 },
    { productId: products["CC-O-M-HT"].id, materialId: materials["BB-KACA-05"], componentSku: "FCC-O-M", componentName: "Kaca Oval M (35x55)", pointsRequired: 2.5, qtyPerUnit: 1, stage: 2, wagePerPcs: 2000, minutesPerPcs: 6.0 },
    { productId: products["CC-O-M-HT"].id, materialId: materials["BB-AMPLAS"], componentSku: "AMP-CC-OM", componentName: "Amplas & Lem Cermin Oval M", pointsRequired: 1.65, qtyPerUnit: 1, stage: 3, wagePerPcs: 1000, minutesPerPcs: 5.0 },
    { productId: products["CC-O-M-HT"].id, materialId: materials["BB-CAT-HT"], componentSku: "CAT-CC-OM", componentName: "Cat Hitam Cermin Oval M", pointsRequired: 1.65, qtyPerUnit: 1, stage: 4, wagePerPcs: 1000, minutesPerPcs: 5.0 },
    { productId: products["CC-O-M-HT"].id, materialId: materials["BB-GANTUNG-STD"], componentSku: "BB-GANTUNG-STD", componentName: "Gantungan Besi Belakang", pointsRequired: 1.0, qtyPerUnit: 1, stage: 5, wagePerPcs: 1000, minutesPerPcs: 2.0 }
  );

  await prisma.bomItem.createMany({ data: bomRows });

  // 5. Orders (ORD-YYYYMMDD-NNN)
  const ordersSeed = [
    {
      orderCode: "ORD-20261221-001",
      marketplaceOrderNo: "261221SHP99101",
      channel: SalesChannel.SHOPEE,
      storeName: "Interiyours Official",
      customerName: "Nadia Putri Maharani",
      customerPhone: "0812-8834-1102",
      shippingAddress: "Jl. Kemang Raya No. 18, Jakarta Selatan",
      courier: "J&T Express",
      trackingNumber: "JP8821904412",
      status: OrderStatus.PROSES_LINI_2,
      isCustom: false,
      customResiSeparate: false,
      settlementStatus: "PENDING",
      targetShipDate: new Date("2026-12-22T15:00:00Z"),
      items: [
        { sku: "EFRA-ABS-1", qty: 2 },
        { sku: "ABS-1", qty: 1 },
      ],
    },
    {
      orderCode: "ORD-20261221-002",
      marketplaceOrderNo: "INV/20261221/TKP/4481",
      channel: SalesChannel.TOKOPEDIA,
      storeName: "Interiyours Official",
      customerName: "Fajar Nugroho",
      customerPhone: "0813-2209-4410",
      shippingAddress: "Komplek Setra Duta Blok C-12, Bandung",
      courier: "SiCepat REG",
      trackingNumber: "004281990122",
      status: OrderStatus.QC_PASS,
      isCustom: false,
      customResiSeparate: false,
      settlementStatus: "PENDING",
      targetShipDate: new Date("2026-12-22T15:00:00Z"),
      items: [{ sku: "CC-B-40-HT", qty: 1 }],
    },
    {
      orderCode: "ORD-20261221-003",
      marketplaceOrderNo: "TTS-57729100381",
      channel: SalesChannel.TIKTOK_SHOP,
      storeName: "Interiyours Studio",
      customerName: "Salsa Aulia",
      customerPhone: "0857-9012-7731",
      shippingAddress: "Jl. Darmo Permai Selatan IV No. 9, Surabaya",
      courier: "JNE Reguler",
      trackingNumber: "JNE029184771",
      status: OrderStatus.PACKING,
      isCustom: false,
      customResiSeparate: false,
      settlementStatus: "PENDING",
      targetShipDate: new Date("2026-12-21T16:00:00Z"),
      items: [
        { sku: "JK-29-HT", qty: 1 },
        { sku: "KY-1", qty: 2 },
      ],
    },
    {
      orderCode: "ORD-20261221-004",
      marketplaceOrderNo: null,
      channel: SalesChannel.WHATSAPP,
      storeName: "Admin WA Studio",
      customerName: "Klinik Estetika Aura",
      customerPhone: "0811-2240-900",
      shippingAddress: "Jl. Riau No. 112, Bandung",
      courier: "Lalamove",
      trackingNumber: null,
      status: OrderStatus.MENUNGGU_STP,
      isCustom: true,
      customResiSeparate: true,
      settlementStatus: "PENDING",
      notes: "Custom ucapan grand opening pada stiker belakang — kirim resi terpisah",
      targetShipDate: new Date("2026-12-23T12:00:00Z"),
      items: [
        { sku: "CC-B-50-NT", qty: 2 },
        { sku: "EFRA-TALI", qty: 3 },
      ],
    },
    {
      orderCode: "ORD-20261221-005",
      marketplaceOrderNo: "261221SHP99188",
      channel: SalesChannel.SHOPEE,
      storeName: "Interiyours Official",
      customerName: "Dimas Pratama",
      customerPhone: "0821-4401-6520",
      shippingAddress: "Jl. Kaliurang KM 7, Sleman, Yogyakarta",
      courier: "SPX Standard",
      trackingNumber: "SPXID0681928371",
      status: OrderStatus.SIAP_KIRIM,
      isCustom: true,
      customResiSeparate: false,
      settlementStatus: "PENDING",
      targetShipDate: new Date("2026-12-21T17:00:00Z"),
      items: [{ sku: "IWC-1", qty: 1 }],
    },
    {
      orderCode: "ORD-20261221-006",
      marketplaceOrderNo: "INV/20261221/TKP/4502",
      channel: SalesChannel.TOKOPEDIA,
      storeName: "Interiyours Official",
      customerName: "Rizky Ramadhan",
      customerPhone: "0819-7712-3304",
      shippingAddress: "BSD City The Zora Cluster Kiyomi No. 7, Tangerang",
      courier: "AnterAja",
      trackingNumber: null,
      status: OrderStatus.BARU,
      isCustom: false,
      customResiSeparate: false,
      settlementStatus: "PENDING",
      targetShipDate: new Date("2026-12-23T15:00:00Z"),
      items: [
        { sku: "JPP-2938-CK", qty: 1 },
        { sku: "CC-O-M-HT", qty: 1 },
      ],
    },
  ];

  const orderMap: Record<string, string> = {};
  for (const o of ordersSeed) {
    const totalAmount = o.items.reduce(
      (sum, it) => sum + products[it.sku].sellingPrice * it.qty,
      0
    );

    const existing = await prisma.order.findUnique({ where: { orderCode: o.orderCode } });
    if (existing) {
      await prisma.order.update({
        where: { id: existing.id },
        data: {
          isCustom: o.isCustom,
          customResiSeparate: o.customResiSeparate,
          settlementStatus: o.settlementStatus,
        },
      });
      orderMap[o.orderCode] = existing.id;
      continue;
    }

    const created = await prisma.order.create({
      data: {
        orderCode: o.orderCode,
        marketplaceOrderNo: o.marketplaceOrderNo,
        channel: o.channel,
        storeName: o.storeName,
        customerName: o.customerName,
        customerPhone: o.customerPhone,
        shippingAddress: o.shippingAddress,
        courier: o.courier,
        trackingNumber: o.trackingNumber,
        totalAmount,
        status: o.status,
        isCustom: o.isCustom,
        customResiSeparate: o.customResiSeparate,
        settlementStatus: o.settlementStatus,
        notes: o.notes,
        targetShipDate: o.targetShipDate,
        items: {
          create: o.items.map((it) => ({
            productId: products[it.sku].id,
            variantSku: it.sku,
            productName: products[it.sku].name,
            qty: it.qty,
            unitPrice: products[it.sku].sellingPrice,
            subtotal: products[it.sku].sellingPrice * it.qty,
          })),
        },
      },
    });
    orderMap[o.orderCode] = created.id;
  }

  // 6. STP Lini 1 (Mingguan Mon-Fri: STP-L1-20261221-001 with all 4 operator stages)
  const existingStp1 = await prisma.stpLini1.findUnique({
    where: { stpCode: "STP-L1-20261221-001" },
    include: { items: true },
  });
  if (!existingStp1) {
    const stp1 = await prisma.stpLini1.create({
      data: {
        stpCode: "STP-L1-20261221-001",
        weekStartDate: new Date("2026-12-21T00:00:00Z"),
        weekEndDate: new Date("2026-12-25T23:59:59Z"),
        status: StpL1Status.BERJALAN,
        createdById: users[Role.ADMIN_OPERASIONAL].id,
        totalPoints: 236.4,
        notes: "Target produksi komponen minggu ke-4 Desember (prioritas EFRA & Cermin Bulat 40).",
        items: {
          create: [
            {
              componentSku: "FJ-EFRA-29",
              componentName: "Frame EFRA Ø 29 cm",
              operatorStage: 1,
              targetQty: 60,
              completedQty: 42,
              defectQty: 1,
              qcPassedQty: 0,
              stockSynced: false,
              pointsPerPcs: 1.0,
              wagePerPcs: 2000,
              qcStatus: QcResult.PENDING,
            },
            {
              componentSku: "TJ-EFRA-29",
              componentName: "Tutup EFRA Ø 29 cm",
              operatorStage: 1,
              targetQty: 60,
              completedQty: 48,
              defectQty: 0,
              qcPassedQty: 48,
              stockSynced: true,
              pointsPerPcs: 1.0,
              wagePerPcs: 1000,
              qcStatus: QcResult.LOLOS,
            },
            {
              componentSku: "CC-B-40",
              componentName: "Frame Kaca Bulat 40",
              operatorStage: 2,
              targetQty: 20,
              completedQty: 14,
              defectQty: 0,
              qcPassedQty: 14,
              stockSynced: true,
              pointsPerPcs: 1.38,
              wagePerPcs: 4000,
              qcStatus: QcResult.LOLOS,
            },
            {
              componentSku: "PJ-N-29",
              componentName: "Plate Jam Normal Ø 29 cm",
              operatorStage: 1,
              targetQty: 50,
              completedQty: 50,
              defectQty: 2,
              qcPassedQty: 50,
              stockSynced: true,
              pointsPerPcs: 1.0,
              wagePerPcs: 2000,
              qcStatus: QcResult.LOLOS,
            },
            {
              componentSku: "AMP-EFRA-29",
              componentName: "Amplas & Lem Frame EFRA",
              operatorStage: 3,
              targetQty: 40,
              completedQty: 32,
              defectQty: 0,
              qcPassedQty: 32,
              stockSynced: true,
              pointsPerPcs: 1.0,
              wagePerPcs: 1000,
              qcStatus: QcResult.LOLOS,
            },
            {
              componentSku: "CAT-EFRA-29",
              componentName: "Cat Finishing Frame EFRA",
              operatorStage: 4,
              targetQty: 40,
              completedQty: 28,
              defectQty: 0,
              qcPassedQty: 28,
              stockSynced: true,
              pointsPerPcs: 1.0,
              wagePerPcs: 1000,
              qcStatus: QcResult.LOLOS,
            },
          ],
        },
      },
      include: { items: true },
    });

    await prisma.stpLini1DailyLog.createMany({
      data: [
        { stpId: stp1.id, stpItemId: stp1.items[0].id, logDate: new Date("2026-12-21T08:00:00Z"), dayOfWeek: "SENIN", operatorName: "Dedi Mulyadi", operatorStage: 1, qtyDone: 22, qtyDefect: 1, pointsUsed: 23.0, notes: "MDF 6mm batch baru lebih padat, potongan rapi." },
        { stpId: stp1.id, stpItemId: stp1.items[0].id, logDate: new Date("2026-12-22T08:00:00Z"), dayOfWeek: "SELASA", operatorName: "Dedi Mulyadi", operatorStage: 1, qtyDone: 20, qtyDefect: 0, pointsUsed: 20.0 },
        { stpId: stp1.id, stpItemId: stp1.items[1].id, logDate: new Date("2026-12-21T10:00:00Z"), dayOfWeek: "SENIN", operatorName: "Dedi Mulyadi", operatorStage: 1, qtyDone: 48, qtyDefect: 0, pointsUsed: 48.0 },
        { stpId: stp1.id, stpItemId: stp1.items[3].id, logDate: new Date("2026-12-22T10:00:00Z"), dayOfWeek: "SELASA", operatorName: "Dedi Mulyadi", operatorStage: 1, qtyDone: 50, qtyDefect: 2, pointsUsed: 52.0 },
        { stpId: stp1.id, stpItemId: stp1.items[2].id, logDate: new Date("2026-12-22T09:00:00Z"), dayOfWeek: "SELASA", operatorName: "Asep Sunandar", operatorStage: 2, qtyDone: 14, qtyDefect: 0, pointsUsed: 19.32 },
        { stpId: stp1.id, stpItemId: stp1.items[4].id, logDate: new Date("2026-12-22T11:00:00Z"), dayOfWeek: "SELASA", operatorName: "Yusuf Hidayat", operatorStage: 3, qtyDone: 32, qtyDefect: 0, pointsUsed: 32.0 },
        { stpId: stp1.id, stpItemId: stp1.items[5].id, logDate: new Date("2026-12-22T13:00:00Z"), dayOfWeek: "SELASA", operatorName: "Taufik Rohman", operatorStage: 4, qtyDone: 28, qtyDefect: 0, pointsUsed: 28.0 },
      ],
    });
  } else {
    // Ensure existing STP L1 items have qcPassedQty & stockSynced set for LOLOS items
    for (const item of existingStp1.items) {
      if (item.qcStatus === QcResult.LOLOS && !item.stockSynced) {
        await prisma.stpLini1Item.update({
          where: { id: item.id },
          data: { qcPassedQty: item.completedQty, stockSynced: true },
        });
      }
    }
  }

  // 7. STP Lini 2 (Historical completed STP-L2-20261220-B01 for ORD-003 & ORD-005 + Active STP-L2-20261221-B01)
  const existingHistStp2 = await prisma.stpLini2.findUnique({
    where: { stpCode: "STP-L2-20261220-B01" },
  });
  if (!existingHistStp2) {
    const histStp2 = await prisma.stpLini2.create({
      data: {
        stpCode: "STP-L2-20261220-B01",
        productionDate: new Date("2026-12-20T00:00:00Z"),
        batch: StpL2Batch.B01,
        status: StpL2Status.SELESAI,
        coordinatorId: users[Role.KOORDINATOR_LINI_2].id,
        notes: "Batch 1 selesai QC 10 menit dan diteruskan ke Packing.",
        orders: {
          create: [
            { orderId: orderMap["ORD-20261221-003"], priority: 1, assemblyStatus: "SELESAI", targetQty: 3, assembledQty: 3 },
            { orderId: orderMap["ORD-20261221-005"], priority: 2, assemblyStatus: "SELESAI", targetQty: 1, assembledQty: 1 },
          ],
        },
      },
    });

    await prisma.qcCheck.createMany({
      data: [
        { stpL2Id: histStp2.id, orderId: orderMap["ORD-20261221-003"], itemSku: "JK-29-HT", clockTestPassed: true, visualCheckPassed: true, result: QcResult.LOLOS, checkedBy: "Agus Wijaya", checkedAt: new Date("2026-12-20T06:00:00Z") },
        { stpL2Id: histStp2.id, orderId: orderMap["ORD-20261221-005"], itemSku: "IWC-1", clockTestPassed: true, visualCheckPassed: true, result: QcResult.LOLOS, checkedBy: "Agus Wijaya", checkedAt: new Date("2026-12-20T06:20:00Z") },
      ],
    });
  }

  const existingStp2 = await prisma.stpLini2.findUnique({
    where: { stpCode: "STP-L2-20261221-B01" },
  });
  if (!existingStp2) {
    const stp2 = await prisma.stpLini2.create({
      data: {
        stpCode: "STP-L2-20261221-B01",
        productionDate: new Date("2026-12-21T00:00:00Z"),
        batch: StpL2Batch.B01,
        status: StpL2Status.PERAKITAN,
        coordinatorId: users[Role.KOORDINATOR_LINI_2].id,
        notes: "Batch 1 pagi — target selesai QC sebelum jam 13.00 WIB.",
        orders: {
          create: [
            { orderId: orderMap["ORD-20261221-001"], priority: 1, assemblyStatus: "PERAKITAN", targetQty: 3, assembledQty: 2 },
            { orderId: orderMap["ORD-20261221-002"], priority: 2, assemblyStatus: "SELESAI", targetQty: 1, assembledQty: 1 },
          ],
        },
      },
    });

    await prisma.qcCheck.createMany({
      data: [
        { stpL2Id: stp2.id, orderId: orderMap["ORD-20261221-001"], itemSku: "EFRA-ABS-1", clockTestStartedAt: new Date("2026-12-21T03:15:00Z"), clockTestPassed: false, visualCheckPassed: true, result: QcResult.PENDING, checkedBy: "Agus Wijaya" },
        { stpL2Id: stp2.id, orderId: orderMap["ORD-20261221-002"], itemSku: "CC-B-40-HT", clockTestStartedAt: null, clockTestPassed: true, visualCheckPassed: true, result: QcResult.LOLOS, checkedBy: "Agus Wijaya", checkedAt: new Date("2026-12-21T04:05:00Z") },
      ],
    });
  }

  // 8. Packing Tasks
  const existingPack1 = await prisma.packingTask.findUnique({ where: { orderId: orderMap["ORD-20261221-003"] } });
  if (!existingPack1) {
    await prisma.packingTask.create({
      data: {
        orderId: orderMap["ORD-20261221-003"],
        assignedToId: users[Role.PACKING].id,
        status: PackingStatus.DIPACKING,
        packageCount: 1,
        courier: "JNE Reguler",
        trackingNumber: "JNE029184771",
        items: {
          create: [
            { itemName: "Jam Kotak Hitam 29x29", sku: "JK-29-HT", qty: 1, packed: true, boxType: "Dus 32x32" },
            { itemName: "Jam Dinding Motif Kayu 1", sku: "KY-1", qty: 2, packed: false, boxType: "Dus 32x32" },
          ],
        },
      },
    });
  }

  const existingPack2 = await prisma.packingTask.findUnique({ where: { orderId: orderMap["ORD-20261221-005"] } });
  if (!existingPack2) {
    await prisma.packingTask.create({
      data: {
        orderId: orderMap["ORD-20261221-005"],
        assignedToId: users[Role.PACKING].id,
        status: PackingStatus.SIAP_DROPOFF,
        packageCount: 1,
        courier: "SPX Standard",
        trackingNumber: "SPXID0681928371",
        dropOffLocation: "SPX Drop Point Buah Batu",
        items: {
          create: [
            { itemName: "Interiyours Custom Wedding 1", sku: "IWC-1", qty: 1, packed: true, boxType: "Dus 32x32" },
          ],
        },
      },
    });
  }

  // 9. Procurement & Purchase Orders (including 1 PR >= Rp 1.000.000 awaiting Owner approval)
  const existingPr = await prisma.procurementRequest.findUnique({ where: { requestCode: "PR-20261221-001" } });
  let po1Id: string | null = null;
  if (!existingPr) {
    const pr1 = await prisma.procurementRequest.create({
      data: {
        requestCode: "PR-20261221-001",
        materialId: materials["BB-KACA-05"],
        requestedById: users[Role.KOORDINATOR_LINI_1].id,
        qtyRequested: 15,
        estimatedCost: 3000000,
        urgency: "MENDESAK",
        reason: "Stok Kaca Cermin 5mm tersisa 11 lembar (di bawah batas minimum 12 lembar).",
        status: ProcurementStatus.DISETUJUI,
        approvedById: users[Role.OWNER].id,
        approvedAt: new Date("2026-12-21T03:00:00Z"),
      },
    });

    const po1 = await prisma.purchaseOrder.create({
      data: {
        poCode: "PO-20261221-001",
        procurementId: pr1.id,
        supplierName: "UD Cermin Jaya Abadi",
        totalAmount: 3000000,
        status: PoStatus.DIKIRIM,
        orderDate: new Date("2026-12-21T04:00:00Z"),
        expectedDate: new Date("2026-12-23T09:00:00Z"),
        notes: "Pengiriman pakai armada supplier + rangka kayu.",
      },
    });
    po1Id = po1.id;

    await prisma.procurementRequest.create({
      data: {
        requestCode: "PR-20261221-002",
        materialId: materials["PK-BUBBLE-125"],
        requestedById: users[Role.PACKING].id,
        qtyRequested: 5,
        estimatedCost: 825000,
        urgency: "NORMAL",
        reason: "Persiapan lonjakan pengiriman akhir tahun (di bawah batas Rp 1 juta).",
        status: ProcurementStatus.PENGAJUAN,
      },
    });
  } else {
    const po1 = await prisma.purchaseOrder.findUnique({ where: { poCode: "PO-20261221-001" } });
    po1Id = po1?.id ?? null;
  }

  // PR >= Rp 1.000.000 awaiting Owner approval
  await prisma.procurementRequest.upsert({
    where: { requestCode: "PR-20261221-003" },
    update: {},
    create: {
      requestCode: "PR-20261221-003",
      materialId: materials["BB-MDF-H-06"],
      requestedById: users[Role.ADMIN_OPERASIONAL].id,
      qtyRequested: 20,
      estimatedCost: 2300000,
      urgency: "MENDESAK",
      reason: "Restock MDF Hijau 6mm untuk rencana STP minggu pertama Januari 2027 (wajib persetujuan Owner >= Rp 1.000.000).",
      status: ProcurementStatus.PENGAJUAN,
    },
  });

  // Open PurchaseOrder for Packing material (PK-BUBBLE-125, qty 6, DIKIRIM)
  const prPacking = await prisma.procurementRequest.upsert({
    where: { requestCode: "PR-20261227-PK1" },
    update: {},
    create: {
      requestCode: "PR-20261227-PK1",
      materialId: materials["PK-BUBBLE-125"],
      requestedById: users[Role.PACKING].id,
      qtyRequested: 6,
      estimatedCost: 990000,
      urgency: "MENDESAK",
      reason: "Restock 6 rol Bubble Wrap 125cm untuk pengemasan akhir tahun.",
      status: ProcurementStatus.DIPESAN,
      approvedById: users[Role.ADMIN_OPERASIONAL].id,
      approvedAt: new Date("2026-12-27T02:00:00Z"),
    },
  });

  await prisma.purchaseOrder.upsert({
    where: { poCode: "PO-20261227-PK1" },
    update: {},
    create: {
      poCode: "PO-20261227-PK1",
      procurementId: prPacking.id,
      supplierName: "CV Kemasan Prima",
      totalAmount: 990000,
      status: PoStatus.DIKIRIM,
      orderDate: new Date("2026-12-27T03:00:00Z"),
      expectedDate: new Date("2026-12-29T09:00:00Z"),
      notes: "6 rol Bubble Wrap 125cm x 50m — siap dicek dan diterima tim Packing.",
    },
  });

  // SpecialPaymentRequest & ApprovalDecision history for Owner
  await prisma.specialPaymentRequest.upsert({
    where: { code: "DP-20261220-001" },
    update: {},
    create: {
      code: "DP-20261220-001",
      title: "DP Pemasok Kayu Jati",
      vendorName: "CV Kayu Makmur",
      amount: 750000,
      status: "MENUNGGU",
      notes: "Uang muka pengadaan bahan kayu frame edisi spesial akhir tahun.",
      requestedBy: "Dian Pratiwi",
      createdAt: new Date("2026-12-20T04:00:00Z"),
    },
  });

  const existingDecisions = await prisma.approvalDecision.count();
  if (existingDecisions === 0) {
    await prisma.approvalDecision.createMany({
      data: [
        {
          entityType: "PENGADAAN",
          entityId: "PR-20261221-001",
          referenceCode: "PR-20261221-001",
          title: "Pengadaan Kaca Cermin 5 mm (15 Lembar)",
          amount: 3000000,
          decision: "DISETUJUI",
          reason: "Stok kaca di bawah batas minimum 12 lembar, segera terbitkan PO.",
          decidedBy: "Hendra Kusuma",
          decidedAt: new Date("2026-12-21T03:00:00Z"),
        },
        {
          entityType: "PENGGAJIAN",
          entityId: "PAY-2026-11",
          referenceCode: "PAY-2026-11",
          title: "Penggajian & Borongan Periode November 2026",
          amount: 24850000,
          decision: "DISETUJUI",
          reason: "Slip absensi dan borongan Lini 1 lolos QC sudah diverifikasi.",
          decidedBy: "Hendra Kusuma",
          decidedAt: new Date("2026-11-28T06:30:00Z"),
        },
      ],
    });
  }

  // 10. Finance Accounts, 3-Month Historical Transactions (Oct, Nov, Dec 2026) & Bills
  const bca = await prisma.financeAccount.upsert({
    where: { code: "ACC-BCA-01" },
    update: {},
    create: {
      code: "ACC-BCA-01",
      name: "BCA Operasional Interiyours",
      accountType: "BANK",
      bankName: "BCA",
      accountNumber: "7750-8821-90",
      balance: 84250000,
    },
  });

  const kas = await prisma.financeAccount.upsert({
    where: { code: "ACC-KAS-01" },
    update: {},
    create: {
      code: "ACC-KAS-01",
      name: "Kas Kecil Workshop",
      accountType: "KAS",
      balance: 6850000,
    },
  });

  // Marketplace Wallet Accounts (for Transfer settlement, preventing double revenue)
  for (const mpAcc of [
    { code: "ACC-MP-SHP", name: "Saldo Shopee", accountType: "MARKETPLACE", bankName: "Shopee", balance: 4850000 },
    { code: "ACC-MP-TKP", name: "Saldo Tokopedia", accountType: "MARKETPLACE", bankName: "Tokopedia", balance: 2940000 },
    { code: "ACC-MP-TTS", name: "Saldo TikTok Shop", accountType: "MARKETPLACE", bankName: "TikTok Shop", balance: 1620000 },
  ]) {
    await prisma.financeAccount.upsert({
      where: { code: mpAcc.code },
      update: {},
      create: mpAcc,
    });
  }

  const historicalTxs = [
    // October 2026
    { txCode: "TX-20261015-001", accountId: bca.id, type: TransactionType.PEMASUKAN, category: "PENJUALAN", amount: 15800000, description: "Pencairan saldo Shopee & Tokopedia Oktober 2026", referenceCode: "SHP-WD-20261015", txDate: new Date("2026-10-15T04:00:00Z"), createdById: users[Role.ADMIN_KEUANGAN].id },
    { txCode: "TX-20261022-002", accountId: bca.id, type: TransactionType.PENGELUARAN, category: "BAHAN_BAKU", amount: 5200000, description: "Pembelian MDF 6mm & Kaca Cermin Oktober 2026", referenceCode: "PO-20261020-001", txDate: new Date("2026-10-22T06:00:00Z"), createdById: users[Role.ADMIN_KEUANGAN].id },
    { txCode: "TX-20261028-003", accountId: bca.id, type: TransactionType.PENGELUARAN, category: "GAJI", amount: 6400000, description: "Pembayaran Gaji & Borongan Oktober 2026", referenceCode: "PAY-2026-10", txDate: new Date("2026-10-28T07:00:00Z"), createdById: users[Role.ADMIN_KEUANGAN].id },
    // November 2026
    { txCode: "TX-20261114-001", accountId: bca.id, type: TransactionType.PEMASUKAN, category: "PENJUALAN", amount: 18450000, description: "Pencairan saldo Shopee & TikTok Shop November 2026", referenceCode: "SHP-WD-20261114", txDate: new Date("2026-11-14T04:00:00Z"), createdById: users[Role.ADMIN_KEUANGAN].id },
    { txCode: "TX-20261119-002", accountId: bca.id, type: TransactionType.PENGELUARAN, category: "BAHAN_BAKU", amount: 6150000, description: "Pembelian MDF 6mm, 3mm & Mesin Jam Sweep November", referenceCode: "PO-20261118-002", txDate: new Date("2026-11-19T05:00:00Z"), createdById: users[Role.ADMIN_KEUANGAN].id },
    { txCode: "TX-20261128-003", accountId: bca.id, type: TransactionType.PENGELUARAN, category: "LISTRIK", amount: 1750000, description: "Tagihan Listrik Workshop November 2026", referenceCode: "PLN-2026-11", txDate: new Date("2026-11-28T06:00:00Z"), createdById: users[Role.ADMIN_KEUANGAN].id },
    // December 2026
    { txCode: "TX-20261221-001", accountId: bca.id, type: TransactionType.PEMASUKAN, category: "PENJUALAN", amount: 14250000, description: "Pencairan saldo Shopee Periode 14-20 Des 2026", referenceCode: "SHP-WD-20261220", txDate: new Date("2026-12-21T02:00:00Z"), createdById: users[Role.ADMIN_KEUANGAN].id },
    { txCode: "TX-20261221-002", accountId: bca.id, type: TransactionType.PEMASUKAN, category: "PENJUALAN", amount: 6480000, description: "Pencairan saldo Tokopedia Periode 14-20 Des 2026", referenceCode: "TKP-WD-20261220", txDate: new Date("2026-12-21T03:30:00Z"), createdById: users[Role.ADMIN_KEUANGAN].id },
    { txCode: "TX-20261221-003", accountId: bca.id, type: TransactionType.PENGELUARAN, category: "BAHAN_BAKU", amount: 4600000, description: "Pembelian 40 lembar MDF Hijau 6mm - CV Kayu Makmur", referenceCode: "PO-20261218-004", txDate: new Date("2026-12-19T05:00:00Z"), createdById: users[Role.ADMIN_KEUANGAN].id },
    { txCode: "TX-20261221-004", accountId: kas.id, type: TransactionType.PENGELUARAN, category: "OPERASIONAL", amount: 425000, description: "Pembelian lakban, pisau cutter, dan konsumsi lembur", txDate: new Date("2026-12-20T09:00:00Z"), createdById: users[Role.ADMIN_KEUANGAN].id },
  ];

  for (const tx of historicalTxs) {
    await prisma.financeTransaction.upsert({
      where: { txCode: tx.txCode },
      update: {},
      create: tx,
    });
  }

  await prisma.bill.upsert({
    where: { billCode: "BILL-202612-001" },
    update: { purchaseOrderId: po1Id },
    create: {
      billCode: "BILL-202612-001",
      purchaseOrderId: po1Id,
      vendorName: "UD Cermin Jaya Abadi",
      category: "BAHAN_BAKU",
      amount: 3000000,
      paidAmount: 0,
      dueDate: new Date("2026-12-28T00:00:00Z"),
      status: BillStatus.BELUM_BAYAR,
      notes: "Tagihan PO-20261221-001 Kaca 5mm",
    },
  });

  await prisma.bill.upsert({
    where: { billCode: "BILL-202612-002" },
    update: {},
    create: {
      billCode: "BILL-202612-002",
      vendorName: "PLN Workshop Bandung",
      category: "LISTRIK",
      amount: 1850000,
      paidAmount: 0,
      dueDate: new Date("2026-12-20T00:00:00Z"),
      status: BillStatus.JATUH_TEMPO,
      notes: "Listrik 3 phase bulan Desember",
    },
  });

  // 11. HPP Records
  const existingHpp = await prisma.hppRecord.count();
  if (existingHpp === 0) {
    await prisma.hppRecord.createMany({
      data: [
        { productId: products["EFRA-ABS-1"].id, period: "2026-12", materialCost: 23500, laborCost: 11500, overheadCost: 4800, packingCost: 5000, totalHpp: 44800, sellingPrice: 104900, marginPercent: 57.3 },
        { productId: products["CC-B-40-HT"].id, period: "2026-12", materialCost: 48500, laborCost: 15000, overheadCost: 6500, packingCost: 8500, totalHpp: 78500, sellingPrice: 169000, marginPercent: 53.6 },
        { productId: products["ABS-1"].id, period: "2026-12", materialCost: 14500, laborCost: 6500, overheadCost: 3000, packingCost: 4500, totalHpp: 28500, sellingPrice: 68703, marginPercent: 58.5 },
      ],
    });
  }

  // 12. Employees (4 Lini 1, 4 Lini 2, 2 Packing, 2 Admin = 12 total), 5-Day Attendance & Exact Payroll
  const employeesData = [
    { empCode: "EMP-001", name: "Dedi Mulyadi", division: "LINI_1", position: "Operator 1 (Potong & Plate)", employeeType: EmployeeType.BORONGAN, baseSalary: 0, dailyRate: 0 },
    { empCode: "EMP-002", name: "Asep Sunandar", division: "LINI_1", position: "Operator 2 (Frame Cermin)", employeeType: EmployeeType.BORONGAN, baseSalary: 0, dailyRate: 0 },
    { empCode: "EMP-003", name: "Yusuf Hidayat", division: "LINI_1", position: "Operator 3 (Amplas & Lem)", employeeType: EmployeeType.BORONGAN, baseSalary: 0, dailyRate: 0 },
    { empCode: "EMP-004", name: "Taufik Rohman", division: "LINI_1", position: "Operator 4 (Cat & Finishing)", employeeType: EmployeeType.BORONGAN, baseSalary: 0, dailyRate: 0 },
    { empCode: "EMP-005", name: "Agus Wijaya", division: "LINI_2", position: "Koordinator Lini 2 & QC", employeeType: EmployeeType.TETAP, baseSalary: 4200000, dailyRate: 160000 },
    { empCode: "EMP-006", name: "Siti Rahayu", division: "PACKING", position: "Koordinator Packing & Drop-off", employeeType: EmployeeType.TETAP, baseSalary: 3500000, dailyRate: 135000 },
    { empCode: "EMP-007", name: "Rina Kartika", division: "OPERASIONAL", position: "Admin Operasional", employeeType: EmployeeType.TETAP, baseSalary: 4500000, dailyRate: 175000 },
    { empCode: "EMP-008", name: "Dian Pratiwi", division: "KEUANGAN", position: "Admin Keuangan", employeeType: EmployeeType.TETAP, baseSalary: 4800000, dailyRate: 185000 },
    { empCode: "EMP-009", name: "Hendri Setiawan", division: "LINI_2", position: "Operator Perakitan Lini 2", employeeType: EmployeeType.TETAP, baseSalary: 3400000, dailyRate: 130000 },
    { empCode: "EMP-010", name: "Riko Pratama", division: "LINI_2", position: "Operator Perakitan Lini 2", employeeType: EmployeeType.TETAP, baseSalary: 3400000, dailyRate: 130000 },
    { empCode: "EMP-011", name: "Fajar Ramadhan", division: "LINI_2", position: "Operator QC Uji Jam Lini 2", employeeType: EmployeeType.HARIAN, baseSalary: 0, dailyRate: 125000 },
    { empCode: "EMP-012", name: "Dewi Lestari", division: "PACKING", position: "Staff Packing & Resi", employeeType: EmployeeType.TETAP, baseSalary: 3200000, dailyRate: 125000 },
  ];

  const empMap: Record<string, string> = {};
  for (const e of employeesData) {
    const rec = await prisma.employee.upsert({
      where: { empCode: e.empCode },
      update: e,
      create: e,
    });
    empMap[e.empCode] = rec.id;
  }

  // Link existing StpLini1DailyLog records to employeeId by operatorName
  const opNameToCode: Record<string, string> = {
    "Dedi Mulyadi": "EMP-001",
    "Asep Sunandar": "EMP-002",
    "Yusuf Hidayat": "EMP-003",
    "Taufik Rohman": "EMP-004",
  };
  for (const [opName, empCode] of Object.entries(opNameToCode)) {
    await prisma.stpLini1DailyLog.updateMany({
      where: { operatorName: opName, employeeId: null },
      data: { employeeId: empMap[empCode] },
    });
  }

  // Full 5-day attendance (Dec 14–18) + Dec 21 for all 8 employees
  const attendanceDates = [
    "2026-12-14",
    "2026-12-15",
    "2026-12-16",
    "2026-12-17",
    "2026-12-18",
    "2026-12-21",
  ];
  for (const dateStr of attendanceDates) {
    const d = new Date(`${dateStr}T00:00:00Z`);
    for (const [code, empId] of Object.entries(empMap)) {
      const isLate = code === "EMP-003" && dateStr === "2026-12-21";
      const isOvertime = code === "EMP-001" && (dateStr === "2026-12-18" || dateStr === "2026-12-21");
      await prisma.attendance.upsert({
        where: { employeeId_date: { employeeId: empId, date: d } },
        update: {},
        create: {
          employeeId: empId,
          date: d,
          checkIn: new Date(`${dateStr}T${isLate ? "01:35:00" : "01:02:00"}Z`),
          checkOut: new Date(`${dateStr}T${isOvertime ? "11:00:00" : "10:00:00"}Z`),
          status: isLate ? AttendanceStatus.TERLAMBAT : AttendanceStatus.HADIR,
          overtimeMinutes: isOvertime ? 60 : 0,
        },
      });
    }
  }

  // PayrollRun with dynamically computed exact totalGross & totalNet (0 discrepancy!)
  const payrollItemsSeed = [
    { code: "EMP-001", basePay: 0, boronganPay: 148000, overtimePay: 150000, allowance: 200000, deduction: 0, notes: "Borongan QC Lolos Lini 1 Operator 1" },
    { code: "EMP-002", basePay: 0, boronganPay: 56000, overtimePay: 0, allowance: 200000, deduction: 0, notes: "Borongan QC Lolos Lini 1 Operator 2" },
    { code: "EMP-003", basePay: 0, boronganPay: 32000, overtimePay: 0, allowance: 150000, deduction: 0, notes: "Borongan QC Lolos Lini 1 Operator 3" },
    { code: "EMP-004", basePay: 0, boronganPay: 28000, overtimePay: 0, allowance: 150000, deduction: 0, notes: "Borongan QC Lolos Lini 1 Operator 4" },
    { code: "EMP-005", basePay: 4200000, boronganPay: 0, overtimePay: 250000, allowance: 300000, deduction: 100000, notes: null },
    { code: "EMP-006", basePay: 3500000, boronganPay: 0, overtimePay: 150000, allowance: 250000, deduction: 50000, notes: null },
    { code: "EMP-007", basePay: 4500000, boronganPay: 0, overtimePay: 0, allowance: 300000, deduction: 75000, notes: null },
    { code: "EMP-008", basePay: 4800000, boronganPay: 0, overtimePay: 0, allowance: 300000, deduction: 75000, notes: null },
    { code: "EMP-009", basePay: 3400000, boronganPay: 0, overtimePay: 0, allowance: 200000, deduction: 0, notes: null },
    { code: "EMP-010", basePay: 3400000, boronganPay: 0, overtimePay: 0, allowance: 200000, deduction: 0, notes: null },
    { code: "EMP-011", basePay: 750000, boronganPay: 0, overtimePay: 0, allowance: 100000, deduction: 0, notes: "6 hari hadir x Rp 125.000" },
    { code: "EMP-012", basePay: 3200000, boronganPay: 0, overtimePay: 0, allowance: 200000, deduction: 0, notes: null },
  ];

  const payrollRun = await prisma.payrollRun.upsert({
    where: { period: "2026-12" },
    update: { payrollCode: "GJI-202612-001" },
    create: {
      payrollCode: "GJI-202612-001",
      period: "2026-12",
      startDate: new Date("2026-12-01T00:00:00Z"),
      endDate: new Date("2026-12-31T23:59:59Z"),
      status: PayrollStatus.DRAFT,
      totalGross: 0,
      totalNet: 0,
    },
  });

  for (const item of payrollItemsSeed) {
    const gross = item.basePay + item.boronganPay + item.overtimePay + item.allowance;
    const netPay = gross - item.deduction;
    await prisma.payrollItem.upsert({
      where: { payrollRunId_employeeId: { payrollRunId: payrollRun.id, employeeId: empMap[item.code] } },
      update: {
        basePay: item.basePay,
        boronganPay: item.boronganPay,
        overtimePay: item.overtimePay,
        allowance: item.allowance,
        deduction: item.deduction,
        netPay,
        notes: item.notes,
      },
      create: {
        payrollRunId: payrollRun.id,
        employeeId: empMap[item.code],
        basePay: item.basePay,
        boronganPay: item.boronganPay,
        overtimePay: item.overtimePay,
        allowance: item.allowance,
        deduction: item.deduction,
        netPay,
        notes: item.notes,
      },
    });
  }

  // Recompute exact PayrollRun totals from live DB items (0 discrepancy guaranteed)
  const allPayrollItems = await prisma.payrollItem.findMany({
    where: { payrollRunId: payrollRun.id },
  });
  const exactTotalGross = allPayrollItems.reduce(
    (s, it) => s + it.basePay + it.boronganPay + it.overtimePay + it.allowance,
    0
  );
  const exactTotalNet = allPayrollItems.reduce((s, it) => s + it.netPay, 0);
  await prisma.payrollRun.update({
    where: { id: payrollRun.id },
    data: { totalGross: exactTotalGross, totalNet: exactTotalNet },
  });

  // 14. Master Suppliers
  const suppliersSeed = [
    { code: "SUP-001", name: "CV Kayu Makmur Bandung", phone: "022-7512340", email: "sales@kayumakmur.co.id", address: "Jl. Soekarno Hatta No. 412, Bandung", category: "MDF_KAYU" },
    { code: "SUP-002", name: "UD Cermin Jaya Abadi", phone: "022-6018890", email: "order@cerminjaya.id", address: "Jl. Kopo Bihbul No. 88, Bandung", category: "KACA_CERMIN" },
    { code: "SUP-003", name: "Toko Bangunan Mitra", phone: "0812-2090-4455", email: "mitra.tb@gmail.com", address: "Jl. Buah Batu No. 190, Bandung", category: "CAT_FINISHING" },
    { code: "SUP-004", name: "CV Warna Lestari", phone: "022-5204411", email: "cs@warnalestari.co.id", address: "Jl. Moch. Toha KM 5, Bandung", category: "CAT_FINISHING" },
    { code: "SUP-005", name: "PT Horologi Nusantara", phone: "021-6509988", email: "b2b@horologinusantara.co.id", address: "Kawasan Industri Sunter, Jakarta Utara", category: "AKSESORIS_JAM" },
    { code: "SUP-006", name: "CV Kemasan Prima", phone: "022-7803312", email: "halo@kemasanprima.id", address: "Jl. AH Nasution No. 75, Bandung", category: "KEMASAN" },
  ];
  for (const sup of suppliersSeed) {
    await prisma.supplier.upsert({
      where: { code: sup.code },
      update: sup,
      create: sup,
    });
  }

  // 15. Approval Policies (Owner Kebijakan Persetujuan)
  const policiesSeed = [
    { key: "PR_THRESHOLD", label: "Batas Pengadaan Wajib Persetujuan Owner", thresholdAmount: 1000000, requiredRole: "OWNER" },
    { key: "PAYROLL_APPROVAL", label: "Persetujuan Penggajian Mingguan / Bulanan", thresholdAmount: 0, requiredRole: "OWNER" },
    { key: "SPECIAL_PAYMENT", label: "Persetujuan Pembayaran Khusus / DP Pemasok", thresholdAmount: 500000, requiredRole: "OWNER" },
  ];
  for (const pol of policiesSeed) {
    await prisma.approvalPolicy.upsert({
      where: { key: pol.key },
      update: { label: pol.label, thresholdAmount: pol.thresholdAmount, requiredRole: pol.requiredRole },
      create: pol,
    });
  }

  // 16. Initial Notifications, Activity Logs & 3D Saved Designs
  const existingNotifs = await prisma.notification.count();
  if (existingNotifs === 0) {
    await prisma.notification.createMany({
      data: [
        { role: "OWNER", title: "Pengadaan Menunggu Persetujuan", body: "PR-20261221-003 (MDF Hijau 6mm, Rp 2.300.000) membutuhkan persetujuan Owner.", link: "/owner" },
        { role: "OWNER", title: "Pembayaran Khusus DP Pemasok", body: "DP-20261220-001 sebesar Rp 750.000 diajukan oleh Dian Pratiwi.", link: "/owner" },
        { role: "ADMIN_OPERASIONAL", title: "Stok Kaca Cermin 5 mm Kritis", body: "Sisa stok 11 lembar (batas minimum 12 lembar). PO-20261221-001 dalam pengiriman.", link: "/operasional/stok" },
        { role: "ADMIN_KEUANGAN", title: "Tagihan PLN Jatuh Tempo", body: "BILL-202612-002 (PLN Workshop Bandung, Rp 1.850.000) telah jatuh tempo.", link: "/keuangan/transaksi?tab=bills" },
        { role: "PACKING", title: "PO Kemasan Tiba di Gudang", body: "PO-20261227-PK1 (6 rol Bubble Wrap) siap diperiksa di Penerimaan PO Kemasan.", link: "/packing" },
      ],
    });
  }

  const existingLogs = await prisma.activityLog.count();
  if (existingLogs === 0) {
    await prisma.activityLog.createMany({
      data: [
        { actorName: "Rina Kartika", actorRole: "ADMIN_OPERASIONAL", module: "STP_L1", action: "Menerbitkan STP Mingguan", targetCode: "STP-L1-20261221-001", details: "Target 236,4 poin untuk 4 tahap operator borongan." },
        { actorName: "Agus Wijaya", actorRole: "KOORDINATOR_LINI_2", module: "STP_L2", action: "Meloloskan QC Uji Jam 10 Menit", targetCode: "ORD-20261221-002", details: "Cermin Bulat Ø 40 cm Hitam lulus pemeriksaan visual." },
        { actorName: "Siti Rahayu", actorRole: "PACKING", module: "PACKING", action: "Menyiapkan Paket Drop-Off", targetCode: "ORD-20261221-005", details: "Resi SPXID0681928371 siap serah terima ke SPX Buah Batu." },
        { actorName: "Dian Pratiwi", actorRole: "ADMIN_KEUANGAN", module: "KEUANGAN", action: "Mengajukan DP Pemasok", targetCode: "DP-20261220-001", details: "DP Pemasok Kayu Jati Rp 750.000 menunggu persetujuan Owner." },
      ],
    });
  }

  const existingDesigns = await prisma.savedDesign.count();
  if (existingDesigns === 0) {
    await prisma.savedDesign.createMany({
      data: [
        {
          customerName: "Nadia & Raka",
          customerPhone: "0812-8834-1102",
          productType: "JAM_EFRA",
          productName: "Jam Dinding EFRA Oak Custom",
          baseImage: "/3d-assets/3D_Jam_Dinding_EFRA_Oak.png",
          stickersJson: JSON.stringify([{ id: "st-1", type: "leaf", x: 50, y: 34, scale: 1.1 }]),
          customText: "Nadia & Raka · 26.12.2026",
          totalPrice: 129000,
          notes: "Untuk hadiah pernikahan sahabat, minta kemasan kado.",
        },
        {
          customerName: "Kafe Kopi Karsa",
          customerPhone: "0811-2240-900",
          productType: "CERMIN_ARC",
          productName: "Cermin Arc Endless Blue",
          baseImage: "/3d-assets/3D_Cermin_Arc_EndlessBlue.png",
          stickersJson: JSON.stringify([{ id: "st-2", type: "arch", x: 50, y: 24, scale: 1.0 }]),
          customText: "KOPI KARSA STUDIO",
          totalPrice: 235000,
          notes: "Pemesanan grosir 10 unit untuk area foto kafe.",
        },
      ],
    });
  }

  // 13. Inbox Messages (Real DB-backed customer conversations)
  const existingInbox = await prisma.inboxMessage.count();
  if (existingInbox === 0) {
    await prisma.inboxMessage.createMany({
      data: [
        {
          orderId: orderMap["ORD-20261221-004"],
          channel: SalesChannel.WHATSAPP,
          customerName: "Klinik Estetika Aura",
          sender: "CUSTOMER",
          body: "Halo admin Interiyours, untuk 2 Cermin Bulat 50 Natural & 3 EFRA Tali kami minta tambahan kartu ucapan Grand Opening dan dikirim dengan resi terpisah ya.",
          isCustomRequest: true,
          createdAt: new Date("2026-12-21T02:10:00Z"),
        },
        {
          orderId: orderMap["ORD-20261221-004"],
          channel: SalesChannel.WHATSAPP,
          customerName: "Klinik Estetika Aura",
          sender: "ADMIN",
          body: "Siap Kak, sudah kami catat di ORD-20261221-004 sebagai pesanan custom dengan resi terpisah. Estimasi kirim 23 Des via Lalamove.",
          isCustomRequest: true,
          createdAt: new Date("2026-12-21T02:18:00Z"),
        },
        {
          orderId: orderMap["ORD-20261221-005"],
          channel: SalesChannel.SHOPEE,
          customerName: "Dimas Pratama",
          sender: "CUSTOMER",
          body: "Kak untuk Jam Custom Wedding IWC-1 tulisan nama mempelai 'Dimas & Ayu - 26 Des 2026' sudah sesuai ya?",
          isCustomRequest: true,
          createdAt: new Date("2026-12-20T05:30:00Z"),
        },
        {
          orderId: orderMap["ORD-20261221-005"],
          channel: SalesChannel.SHOPEE,
          customerName: "Dimas Pratama",
          sender: "ADMIN",
          body: "Betul Kak Dimas, sudah lolos QC uji mesin jam 10 menit dan sekarang sudah siap drop-off ke SPX Buah Batu.",
          isCustomRequest: true,
          createdAt: new Date("2026-12-21T03:05:00Z"),
        },
        {
          orderId: null,
          channel: SalesChannel.TOKOPEDIA,
          customerName: "Arsitek Studio Karsa",
          sender: "CUSTOMER",
          body: "Permisi, apakah Cermin Oval M 35x55 Hitam bisa pesan 10 pcs untuk proyek kafe di Dago? Minta estimasi waktu produksi.",
          isCustomRequest: true,
          createdAt: new Date("2026-12-21T04:40:00Z"),
        },
      ],
    });
  }

  console.log("Seeding completed successfully.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
