export interface StpL1Item {
  id: string;
  stpId: string;
  componentSku: string;
  componentName: string;
  operatorStage: number;
  targetQty: number;
  completedQty: number;
  defectQty: number;
  qcPassedQty: number;
  stockSynced: boolean;
  pointsPerPcs: number;
  qcStatus: string;
}

export interface DailyLog {
  id: string;
  logDate: string;
  dayOfWeek: string;
  operatorName: string;
  operatorStage: number;
  qtyDone: number;
  qtyDefect: number;
  pointsUsed: number;
  notes: string | null;
  stp?: { stpCode: string };
  stpItem?: { componentSku: string; componentName: string };
}

export interface StpL1 {
  id: string;
  stpCode: string;
  weekStartDate: string;
  weekEndDate: string;
  status: string;
  totalPoints: number;
  notes: string | null;
  items: StpL1Item[];
  dailyLogs: DailyLog[];
}

export interface MaterialItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  stock: number;
  minStock: number;
  pointsPerUnit: number;
  supplierName: string | null;
}

export interface ProcurementItem {
  id: string;
  requestCode: string;
  qtyRequested: number;
  urgency: string;
  status: string;
  reason: string | null;
  createdAt: string;
  material: { sku: string; name: string; unit: string };
}

export interface PoL1Row {
  id: string;
  poCode: string;
  supplierName: string;
  status: string;
  expectedDate?: string | null;
  receivedDate: string | null;
  receivedGoodQty?: number | null;
  receivedDamagedQty?: number | null;
  damageNotes?: string | null;
  procurement: {
    qtyRequested: number;
    material: { id: string; sku: string; name: string; unit: string };
  } | null;
}

export interface ProductRef {
  id: string;
  sku: string;
  name: string;
  category: string;
  type: string;
  size: string | null;
  color: string | null;
  stockReady: number;
  bomItems: {
    componentSku: string;
    componentName: string;
    stage: number;
    pointsRequired: number;
  }[];
}

export interface InventoryReportRow {
  id: string;
  reportCode: string;
  reporterName: string;
  status: string;
  notes: string | null;
  createdAt: string;
}

export interface ActivityLogRow {
  id: string;
  actorName: string;
  action: string;
  targetCode: string | null;
  details: string | null;
  createdAt: string;
}

export interface NotificationRow {
  id: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface EmployeeItem {
  id: string;
  empCode: string;
  name: string;
  position: string;
  todayAttendance: {
    id: string;
    status: string;
    checkIn?: string | null;
    notes?: string | null;
  } | null;
}

export interface AttendanceHistoryRow {
  id: string;
  date: string;
  status: string;
  notes: string | null;
  employee: { name: string; empCode: string; position: string };
}

export interface Lini1Payload {
  activeStp: StpL1 | null;
  stps: StpL1[];
  materials: MaterialItem[];
  procurements: ProcurementItem[];
  purchaseOrders: PoL1Row[];
  products: ProductRef[];
  inventoryReports: InventoryReportRow[];
  activityLogs: ActivityLogRow[];
  notifications: NotificationRow[];
  employees: EmployeeItem[];
  attendanceHistory: AttendanceHistoryRow[];
  recentLogs: DailyLog[];
  kpis: {
    activeStpCount: number;
    targetToday: number;
    doneToday: number;
    weeklyProgressPct: number;
    totalTarget: number;
    totalCompleted: number;
    totalDefect: number;
    qcLolosQty: number;
    reworkCount: number;
    lowStockCount: number;
    presentCount: number;
    totalEmployees: number;
    totalPoints: number;
  };
}
