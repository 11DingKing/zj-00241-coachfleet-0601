const DEPARTED_STATUSES = ["发车", "回库"];
const ACTIVE_PLAN_EXCLUDE_STATUSES = ["回库"];

function datesOverlap(start1, end1, start2, end2) {
  return start1 <= end2 && start2 <= end1;
}

function daysBetween(start, end) {
  const s = new Date(start);
  const e = new Date(end);
  return Math.ceil((e - s) / (1000 * 60 * 60 * 24)) + 1;
}

function getMonthKey(dateStr) {
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function getMaxSegmentPassengers(segmentPassengers) {
  if (!segmentPassengers || segmentPassengers.length === 0) return 0;
  return Math.max(...segmentPassengers.map((s) => s.count));
}

function createSchedulingUtils(store) {
  const { maintenanceSchedules, operationPlans, trainUnits } = store;

  function checkMaintenanceConflict(unitId, departureDate, returnDate) {
    const dep = new Date(departureDate);
    const ret = new Date(returnDate);

    for (const m of maintenanceSchedules) {
      if (m.trainUnitId === unitId) {
        const mStart = new Date(m.startDate);
        const mEnd = new Date(m.endDate);
        if (datesOverlap(dep, ret, mStart, mEnd)) {
          return {
            conflict: true,
            reason: `检修冲突: ${m.type}(${m.startDate}~${m.endDate})`,
          };
        }
      }
    }
    return { conflict: false };
  }

  function checkScheduleConflict(
    unitId,
    departureDate,
    returnDate,
    excludePlanId = null,
  ) {
    const dep = new Date(departureDate);
    const ret = new Date(returnDate);

    const activePlans = operationPlans.filter(
      (p) =>
        p.trainUnitId === unitId &&
        !ACTIVE_PLAN_EXCLUDE_STATUSES.includes(p.status) &&
        p.id !== excludePlanId,
    );
    for (const p of activePlans) {
      const pDep = new Date(p.departureDate);
      const pRet = new Date(p.returnDate);
      if (datesOverlap(dep, ret, pDep, pRet)) {
        return {
          conflict: true,
          reason: `排班冲突: 计划#${p.id}(${p.departureDate}~${p.returnDate}, 状态:${p.status})`,
        };
      }
    }
    return { conflict: false };
  }

  function isUnitAvailable(unit, departureDate, returnDate, excludePlanId = null) {
    const maintCheck = checkMaintenanceConflict(
      unit.id,
      departureDate,
      returnDate,
    );
    if (maintCheck.conflict) {
      return { available: false, reason: maintCheck.reason };
    }

    const scheduleCheck = checkScheduleConflict(
      unit.id,
      departureDate,
      returnDate,
      excludePlanId,
    );
    if (scheduleCheck.conflict) {
      return { available: false, reason: scheduleCheck.reason };
    }

    return { available: true };
  }

  function canLockUnit(unit) {
    return unit.status === "空闲";
  }

  function checkCapacity(unit, maxPassengers) {
    return unit.berthSpec.totalBerths >= maxPassengers;
  }

  function buildSegmentOccupancy(plan, unit) {
    if (!unit || !unit.routeSegments || !unit.routeSegments[plan.route]) {
      return null;
    }
    const segments = unit.routeSegments[plan.route];
    const segmentMap = {};
    if (plan.segmentPassengers) {
      plan.segmentPassengers.forEach((s) => {
        segmentMap[`${s.from}-${s.to}`] = s.count;
      });
    }
    return segments.map((seg) => {
      const key = `${seg.from}-${seg.to}`;
      const count = segmentMap[key] || 0;
      const occupancyRate =
        unit.berthSpec.totalBerths > 0
          ? ((count / unit.berthSpec.totalBerths) * 100).toFixed(1)
          : "0.0";
      return {
        from: seg.from,
        to: seg.to,
        passengerCount: count,
        totalBerths: unit.berthSpec.totalBerths,
        occupancyRate: `${occupancyRate}%`,
      };
    });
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

  function getUnitSchedules(unitId) {
    const maint = maintenanceSchedules.filter((m) => m.trainUnitId === unitId);
    const plans = operationPlans.filter(
      (p) =>
        p.trainUnitId === unitId &&
        !ACTIVE_PLAN_EXCLUDE_STATUSES.includes(p.status),
    );
    return { maintenanceSchedules: maint, activePlans: plans };
  }

  function getMaintenanceDaysInRange(unitId, startDate, endDate) {
    const rangeStart = new Date(startDate);
    const rangeEnd = new Date(endDate);
    const maint = maintenanceSchedules.filter((m) => m.trainUnitId === unitId);

    return maint.reduce((sum, m) => {
      const mStart = new Date(m.startDate);
      const mEnd = new Date(m.endDate);
      const overlapStart = mStart > rangeStart ? mStart : rangeStart;
      const overlapEnd = mEnd < rangeEnd ? mEnd : rangeEnd;
      if (overlapStart <= overlapEnd) {
        return sum + daysBetween(overlapStart, overlapEnd);
      }
      return sum;
    }, 0);
  }

  return {
    checkMaintenanceConflict,
    checkScheduleConflict,
    isUnitAvailable,
    canLockUnit,
    checkCapacity,
    buildSegmentOccupancy,
    calculateSegmentWeightedOccupancy,
    getUnitSchedules,
    getMaintenanceDaysInRange,
  };
}

module.exports = {
  datesOverlap,
  daysBetween,
  getMonthKey,
  getMaxSegmentPassengers,
  DEPARTED_STATUSES,
  ACTIVE_PLAN_EXCLUDE_STATUSES,
  createSchedulingUtils,
};
