import { NextRequest, NextResponse } from "next/server";
import { AttendanceStatus, EmployeeType } from "@prisma/client";
import { prisma, getDbErrorMessage } from "@/lib/db";
import { logActivity } from "@/lib/activity";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const monthParam = searchParams.get("month") ?? "2026-12";
    const divisionParam = searchParams.get("division");

    const [yearStr, monthStr] = monthParam.split("-");
    const year = Number(yearStr) || 2026;
    const month = Number(monthStr) || 12;
    const startDate = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59));

    const whereEmp: Record<string, unknown> = {};
    if (divisionParam && divisionParam !== "ALL") {
      whereEmp.division = divisionParam;
    }

    const [employees, attendances, kasbons] = await Promise.all([
      prisma.employee.findMany({
        where: whereEmp,
        orderBy: [{ division: "asc" }, { empCode: "asc" }],
        include: {
          attendances: {
            where: {
              date: { gte: startDate, lte: endDate },
            },
            orderBy: { date: "desc" },
          },
          kasbons: {
            orderBy: { createdAt: "desc" },
          },
        },
      }),
      prisma.attendance.findMany({
        where: {
          date: { gte: startDate, lte: endDate },
        },
        include: {
          employee: {
            select: {
              id: true,
              empCode: true,
              name: true,
              division: true,
              position: true,
            },
          },
        },
        orderBy: [{ date: "desc" }, { employee: { empCode: "asc" } }],
      }),
      prisma.kasbon.findMany({
        include: {
          employee: {
            select: {
              id: true,
              empCode: true,
              name: true,
              division: true,
              position: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const activeCount = employees.filter((e) => e.isActive).length;
    const divisionCounts = {
      LINI_1: employees.filter((e) => e.division === "LINI_1").length,
      LINI_2: employees.filter((e) => e.division === "LINI_2").length,
      PACKING: employees.filter((e) => e.division === "PACKING").length,
      ADMIN: employees.filter(
        (e) => e.division === "OPERASIONAL" || e.division === "KEUANGAN"
      ).length,
    };

    const attendanceSummary = {
      HADIR: attendances.filter((a) => a.status === "HADIR").length,
      TERLAMBAT: attendances.filter((a) => a.status === "TERLAMBAT").length,
      IZIN: attendances.filter(
        (a) => a.status === "IZIN" || a.status === "IZIN_MENDESAK"
      ).length,
      SAKIT: attendances.filter((a) => a.status === "SAKIT").length,
      CUTI: attendances.filter((a) => a.status === "CUTI").length,
      LIBUR_TERJADWAL: attendances.filter((a) => a.status === "LIBUR_TERJADWAL")
        .length,
      ALPA: attendances.filter((a) => a.status === "ALPA").length,
      totalOvertimeMinutes: attendances.reduce(
        (sum, a) => sum + a.overtimeMinutes,
        0
      ),
    };

    const kasbonSummary = {
      activeCount: kasbons.filter((k) => k.status === "AKTIF").length,
      totalOutstanding: kasbons
        .filter((k) => k.status === "AKTIF")
        .reduce((sum, k) => sum + Math.max(0, k.amount - k.paidAmount), 0),
    };

    return NextResponse.json({
      month: monthParam,
      employees,
      attendances,
      kasbons,
      summary: {
        totalEmployees: employees.length,
        activeCount,
        divisionCounts,
        attendanceSummary,
        kasbonSummary,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const action = String(body.action ?? "create_employee");

    if (action === "record_attendance") {
      const employeeId = String(body.employeeId ?? "");
      const dateStr = String(body.date ?? "");
      const statusRaw = String(body.status ?? "HADIR") as AttendanceStatus;
      const overtimeMinutes = Math.max(
        0,
        Math.round(Number(body.overtimeMinutes ?? 0))
      );
      const notes = body.notes ? String(body.notes).trim() : null;

      if (!employeeId || !dateStr) {
        return NextResponse.json(
          { error: "Karyawan dan tanggal absensi wajib diisi." },
          { status: 400 }
        );
      }

      const [y, m, d] = dateStr.split("-").map(Number);
      const normalizedDate = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 0, 0, 0));

      // Do NOT fabricate fake checkIn/checkOut timestamps on manual admin correction
      const attendance = await prisma.attendance.upsert({
        where: {
          employeeId_date: {
            employeeId,
            date: normalizedDate,
          },
        },
        update: {
          status: statusRaw,
          overtimeMinutes,
          notes,
        },
        create: {
          employeeId,
          date: normalizedDate,
          status: statusRaw,
          overtimeMinutes,
          notes,
        },
        include: {
          employee: {
            select: { id: true, name: true, empCode: true, division: true },
          },
        },
      });

      await logActivity({
        actorName: "Admin Keuangan",
        actorRole: "ADMIN_KEUANGAN",
        module: "KEUANGAN",
        action: "Koreksi / Catat Absensi",
        targetCode: attendance.employee.empCode,
        details: `${attendance.employee.name} (${dateStr}): ${statusRaw}${overtimeMinutes > 0 ? `, lembur ${overtimeMinutes} mnt` : ""}`,
      });

      return NextResponse.json({ attendance }, { status: 201 });
    }

    if (action === "create_kasbon") {
      const employeeId = String(body.employeeId ?? "");
      const amount = Math.round(Number(body.amount ?? 0));
      const reason = body.reason ? String(body.reason).trim() : null;

      if (!employeeId || !Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json(
          { error: "Karyawan dan nominal kasbon wajib diisi." },
          { status: 400 }
        );
      }

      const emp = await prisma.employee.findUnique({ where: { id: employeeId } });
      if (!emp) {
        return NextResponse.json(
          { error: "Karyawan tidak ditemukan." },
          { status: 404 }
        );
      }

      const kasbon = await prisma.kasbon.create({
        data: {
          employeeId,
          amount,
          paidAmount: 0,
          status: "AKTIF",
          reason,
        },
        include: {
          employee: {
            select: { id: true, empCode: true, name: true, division: true },
          },
        },
      });

      await logActivity({
        actorName: "Admin Keuangan",
        actorRole: "ADMIN_KEUANGAN",
        module: "KEUANGAN",
        action: "Catat Kasbon Karyawan",
        targetCode: emp.empCode,
        details: `Kasbon Rp ${amount.toLocaleString("id-ID")} untuk ${emp.name}`,
      });

      return NextResponse.json({ kasbon }, { status: 201 });
    }

    if (action === "pay_kasbon") {
      const kasbonId = String(body.kasbonId ?? "");
      const payAmount = Math.round(Number(body.payAmount ?? 0));

      if (!kasbonId || !Number.isFinite(payAmount) || payAmount <= 0) {
        return NextResponse.json(
          { error: "ID kasbon dan nominal cicilan wajib valid." },
          { status: 400 }
        );
      }

      const existing = await prisma.kasbon.findUnique({
        where: { id: kasbonId },
        include: { employee: true },
      });
      if (!existing) {
        return NextResponse.json(
          { error: "Data kasbon tidak ditemukan." },
          { status: 404 }
        );
      }

      const remaining = Math.max(0, existing.amount - existing.paidAmount);
      const applied = Math.min(remaining, payAmount);
      const newPaid = existing.paidAmount + applied;
      const isLunas = newPaid >= existing.amount;

      const updated = await prisma.kasbon.update({
        where: { id: kasbonId },
        data: {
          paidAmount: newPaid,
          status: isLunas ? "LUNAS" : "AKTIF",
        },
      });

      await logActivity({
        actorName: "Admin Keuangan",
        actorRole: "ADMIN_KEUANGAN",
        module: "KEUANGAN",
        action: isLunas ? "Pelunasan Kasbon" : "Cicilan Kasbon",
        targetCode: existing.employee.empCode,
        details: `Pembayaran Rp ${applied.toLocaleString("id-ID")} oleh ${existing.employee.name}`,
      });

      return NextResponse.json({ kasbon: updated });
    }

    if (action === "update_employee") {
      const id = String(body.id ?? "");
      if (!id) {
        return NextResponse.json(
          { error: "ID karyawan wajib disertakan." },
          { status: 400 }
        );
      }

      const updated = await prisma.employee.update({
        where: { id },
        data: {
          name: body.name ? String(body.name).trim() : undefined,
          division: body.division ? String(body.division) : undefined,
          position: body.position ? String(body.position).trim() : undefined,
          employeeType: body.employeeType
            ? (String(body.employeeType) as EmployeeType)
            : undefined,
          baseSalary:
            body.baseSalary !== undefined
              ? Math.max(0, Math.round(Number(body.baseSalary)))
              : undefined,
          dailyRate:
            body.dailyRate !== undefined
              ? Math.max(0, Math.round(Number(body.dailyRate)))
              : undefined,
          isActive:
            body.isActive !== undefined ? Boolean(body.isActive) : undefined,
        },
      });

      return NextResponse.json({ employee: updated });
    }

    // Default: create_employee
    const name = String(body.name ?? "").trim();
    const division = String(body.division ?? "LINI_1");
    const position = String(body.position ?? "").trim();
    const employeeType = String(
      body.employeeType ?? "TETAP"
    ) as EmployeeType;
    const baseSalary = Math.max(0, Math.round(Number(body.baseSalary ?? 0)));
    const dailyRate = Math.max(0, Math.round(Number(body.dailyRate ?? 0)));

    if (!name || !position) {
      return NextResponse.json(
        { error: "Nama lengkap dan jabatan karyawan wajib diisi." },
        { status: 400 }
      );
    }

    const count = await prisma.employee.count();
    const empCode = `EMP-${String(count + 1).padStart(3, "0")}`;

    const employee = await prisma.employee.create({
      data: {
        empCode,
        name,
        division,
        position,
        employeeType,
        baseSalary,
        dailyRate,
        isActive: true,
      },
    });

    return NextResponse.json({ employee }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: getDbErrorMessage(err) },
      { status: 400 }
    );
  }
}
