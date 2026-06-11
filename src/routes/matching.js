const express = require("express");
const {
  trainUnits,
  maintenanceSchedules,
  operationPlans,
} = require("../store");

const router = express.Router();

function datesOverlap(start1, end1, start2, end2) {
  return start1 <= end2 && start2 <= end1;
}

function isUnitAvailable(unit, departureDate, returnDate) {
  const dep = new Date(departureDate);
  const ret = new Date(returnDate);

  for (const m of maintenanceSchedules) {
    if (m.trainUnitId === unit.id) {
      const mStart = new Date(m.startDate);
      const mEnd = new Date(m.endDate);
      if (datesOverlap(dep, ret, mStart, mEnd)) {
        return {
          available: false,
          reason: `检修冲突: ${m.type}(${m.startDate}~${m.endDate})`,
        };
      }
    }
  }

  const activePlans = operationPlans.filter(
    (p) => p.trainUnitId === unit.id && !["回库"].includes(p.status),
  );
  for (const p of activePlans) {
    const pDep = new Date(p.departureDate);
    const pRet = new Date(p.returnDate);
    if (datesOverlap(dep, ret, pDep, pRet)) {
      return {
        available: false,
        reason: `排班冲突: 计划#${p.id}(${p.departureDate}~${p.returnDate}, 状态:${p.status})`,
      };
    }
  }

  return { available: true };
}

router.post("/match", (req, res) => {
  const {
    route,
    departureDate,
    returnDate,
    passengerCount,
    formationType,
    elderlyFriendly,
  } = req.body;
  if (!route || !departureDate || !returnDate || !passengerCount) {
    return res
      .status(400)
      .json({
        error: "缺少必填字段: route, departureDate, returnDate, passengerCount",
      });
  }

  const results = [];

  for (const unit of trainUnits) {
    if (!unit.serviceableRoutes.includes(route)) continue;
    if (unit.berthSpec.totalBerths < passengerCount) continue;
    if (formationType && unit.formationType !== formationType) continue;
    if (
      elderlyFriendly !== undefined &&
      unit.elderlyFriendly !== elderlyFriendly
    )
      continue;

    const check = isUnitAvailable(unit, departureDate, returnDate);
    results.push({
      unit: {
        id: unit.id,
        name: unit.name,
        formationType: unit.formationType,
        totalBerths: unit.berthSpec.totalBerths,
        elderlyFriendly: unit.elderlyFriendly,
        currentStatus: unit.status,
      },
      available: check.available,
      reason: check.available ? null : check.reason,
    });
  }

  results.sort((a, b) => {
    if (a.available && !b.available) return -1;
    if (!a.available && b.available) return 1;
    return a.unit.totalBerths - b.unit.totalBerths;
  });

  res.json({
    criteria: {
      route,
      departureDate,
      returnDate,
      passengerCount,
      formationType,
      elderlyFriendly,
    },
    matchCount: results.filter((r) => r.available).length,
    results,
  });
});

router.get("/unit/:unitId/schedule", (req, res) => {
  const { unitId } = req.params;
  const unit = trainUnits.find((u) => u.id === unitId);
  if (!unit) return res.status(404).json({ error: "车组不存在" });

  const maint = maintenanceSchedules.filter((m) => m.trainUnitId === unitId);
  const plans = operationPlans.filter(
    (p) => p.trainUnitId === unitId && !["回库"].includes(p.status),
  );

  res.json({
    unit: { id: unit.id, name: unit.name, status: unit.status },
    maintenanceSchedules: maint,
    activePlans: plans,
  });
});

module.exports = router;
