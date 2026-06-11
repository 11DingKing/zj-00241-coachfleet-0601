const express = require("express");
const {
  trainUnits,
  maintenanceSchedules,
  operationPlans,
} = require("../store");

const router = express.Router();

const DEPARTED_STATUSES = ["发车", "回库"];

function daysBetween(start, end) {
  const s = new Date(start);
  const e = new Date(end);
  return Math.ceil((e - s) / (1000 * 60 * 60 * 24)) + 1;
}

function getMonthKey(dateStr) {
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function calculateSegmentWeightedOccupancy(plan, unit) {
  if (!unit) {
    return { passengerSum: 0, capacitySum: 0 };
  }
  if (plan.segmentPassengers && plan.segmentPassengers.length > 0) {
    const passengerSum = plan.segmentPassengers.reduce(
      (sum, s) => sum + s.count,
      0,
    );
    const segmentCount = plan.segmentPassengers.length;
    const capacitySum = segmentCount * unit.berthSpec.totalBerths;
    return { passengerSum, capacitySum };
  }
  return {
    passengerSum: plan.passengerCount,
    capacitySum: unit.berthSpec.totalBerths,
  };
}

router.get("/by-unit", (req, res) => {
  const { trainUnitId, month } = req.query;

  let units = trainUnits;
  if (trainUnitId) {
    units = units.filter((u) => u.id === trainUnitId);
  }

  const result = units.map((unit) => {
    let plans = operationPlans.filter((p) => p.trainUnitId === unit.id);
    let maint = maintenanceSchedules.filter((m) => m.trainUnitId === unit.id);

    if (month) {
      plans = plans.filter((p) => getMonthKey(p.departureDate) === month);
      maint = maint.filter(
        (m) =>
          getMonthKey(m.startDate) === month ||
          getMonthKey(m.endDate) === month,
      );
    }

    const completedTrips = plans.filter((p) => p.status === "回库").length;
    const departedPlans = plans.filter((p) =>
      DEPARTED_STATUSES.includes(p.status),
    );
    const totalTrips = departedPlans.length;

    let weightedPassengerSum = 0;
    let weightedCapacitySum = 0;
    const planDetails = plans.map((p) => {
      const u = trainUnits.find((u2) => u2.id === p.trainUnitId);
      const { passengerSum, capacitySum } = calculateSegmentWeightedOccupancy(
        p,
        u,
      );
      if (DEPARTED_STATUSES.includes(p.status)) {
        weightedPassengerSum += passengerSum;
        weightedCapacitySum += capacitySum;
      }
      const planOccupancy =
        capacitySum > 0
          ? ((passengerSum / capacitySum) * 100).toFixed(1)
          : "0.0";
      const maxSegmentPassengers = p.segmentPassengers
        ? Math.max(...p.segmentPassengers.map((s) => s.count), 0)
        : p.passengerCount;
      return {
        planId: p.id,
        route: p.route,
        departureDate: p.departureDate,
        status: p.status,
        maxSegmentPassengers,
        totalBerths: u ? u.berthSpec.totalBerths : 0,
        segmentPassengers: p.segmentPassengers || null,
        occupancyRate: `${planOccupancy}%`,
      };
    });

    const occupancyRate =
      weightedCapacitySum > 0
        ? ((weightedPassengerSum / weightedCapacitySum) * 100).toFixed(1)
        : "0.0";

    const maintenanceDays = maint.reduce((sum, m) => {
      return sum + daysBetween(m.startDate, m.endDate);
    }, 0);

    return {
      unitId: unit.id,
      unitName: unit.name,
      formationType: unit.formationType,
      currentStatus: unit.status,
      totalTrips,
      completedTrips,
      occupancyRate: `${occupancyRate}%`,
      segmentWeighted: {
        totalPassengerSegments: weightedPassengerSum,
        totalCapacitySegments: weightedCapacitySum,
      },
      planDetails,
      maintenanceDays,
      maintenanceSchedules: maint,
    };
  });

  res.json(result);
});

router.get("/by-month", (req, res) => {
  const { trainUnitId, year } = req.query;

  let plans = [...operationPlans];
  let maint = [...maintenanceSchedules];

  if (trainUnitId) {
    plans = plans.filter((p) => p.trainUnitId === trainUnitId);
    maint = maint.filter((m) => m.trainUnitId === trainUnitId);
  }

  if (year) {
    plans = plans.filter((p) => p.departureDate.startsWith(year));
    maint = maint.filter(
      (m) => m.startDate.startsWith(year) || m.endDate.startsWith(year),
    );
  }

  const monthMap = {};

  plans.forEach((p) => {
    const key = getMonthKey(p.departureDate);
    if (!monthMap[key]) {
      monthMap[key] = {
        month: key,
        trips: 0,
        completedTrips: 0,
        totalPassengers: 0,
        totalBerthCapacity: 0,
        weightedPassengerSum: 0,
        weightedCapacitySum: 0,
      };
    }
    const isDeparted = DEPARTED_STATUSES.includes(p.status);
    if (isDeparted) {
      monthMap[key].trips++;
    }
    if (p.status === "回库") monthMap[key].completedTrips++;
    if (isDeparted) {
      monthMap[key].totalPassengers += p.passengerCount;
      const u = trainUnits.find((u2) => u2.id === p.trainUnitId);
      if (u) {
        monthMap[key].totalBerthCapacity += u.berthSpec.totalBerths;
        const { passengerSum, capacitySum } = calculateSegmentWeightedOccupancy(
          p,
          u,
        );
        monthMap[key].weightedPassengerSum += passengerSum;
        monthMap[key].weightedCapacitySum += capacitySum;
      }
    }
  });

  maint.forEach((m) => {
    const key = getMonthKey(m.startDate);
    if (!monthMap[key]) {
      monthMap[key] = {
        month: key,
        trips: 0,
        completedTrips: 0,
        totalPassengers: 0,
        totalBerthCapacity: 0,
        weightedPassengerSum: 0,
        weightedCapacitySum: 0,
        maintenanceDays: 0,
      };
    }
    if (!monthMap[key].maintenanceDays) monthMap[key].maintenanceDays = 0;
    monthMap[key].maintenanceDays += daysBetween(m.startDate, m.endDate);
  });

  const result = Object.values(monthMap).map((m) => {
    const occupancyRate =
      m.weightedCapacitySum > 0
        ? `${((m.weightedPassengerSum / m.weightedCapacitySum) * 100).toFixed(1)}%`
        : "0.0%";
    return {
      month: m.month,
      trips: m.trips,
      completedTrips: m.completedTrips,
      totalPassengers: m.totalPassengers,
      totalBerthCapacity: m.totalBerthCapacity,
      occupancyRate,
      segmentWeighted: {
        totalPassengerSegments: m.weightedPassengerSum || 0,
        totalCapacitySegments: m.weightedCapacitySum || 0,
      },
      maintenanceDays: m.maintenanceDays || 0,
    };
  });

  result.sort((a, b) => a.month.localeCompare(b.month));

  res.json(result);
});

router.get("/overview", (req, res) => {
  const totalUnits = trainUnits.length;
  const idleUnits = trainUnits.filter((u) => u.status === "空闲").length;
  const lockedUnits = trainUnits.filter((u) => u.status === "已锁定").length;
  const runningUnits = trainUnits.filter((u) => u.status === "运行中").length;
  const maintenanceUnits = trainUnits.filter(
    (u) => u.status === "检修中",
  ).length;

  const totalPlans = operationPlans.length;
  const plansByStatus = {};
  operationPlans.forEach((p) => {
    plansByStatus[p.status] = (plansByStatus[p.status] || 0) + 1;
  });

  const totalCompletedTrips = operationPlans.filter(
    (p) => p.status === "回库",
  ).length;

  res.json({
    trainUnits: {
      total: totalUnits,
      idle: idleUnits,
      locked: lockedUnits,
      running: runningUnits,
      maintenance: maintenanceUnits,
    },
    operationPlans: {
      total: totalPlans,
      byStatus: plansByStatus,
      completedTrips: totalCompletedTrips,
    },
  });
});

module.exports = router;
