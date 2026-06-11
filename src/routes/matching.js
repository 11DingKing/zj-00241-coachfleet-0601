const express = require("express");
const {
  trainUnits,
  maintenanceSchedules,
  operationPlans,
} = require("../store");
const {
  getMaxSegmentPassengers,
  createSchedulingUtils,
} = require("../utils/scheduling");

const store = { trainUnits, maintenanceSchedules, operationPlans };
const schedulingUtils = createSchedulingUtils(store);
const { isUnitAvailable, buildSegmentOccupancy, getUnitSchedules } =
  schedulingUtils;

const router = express.Router();

router.post("/match", (req, res) => {
  const {
    route,
    departureDate,
    returnDate,
    passengerCount,
    segmentPassengers,
    formationType,
    elderlyFriendly,
  } = req.body;
  if (!route || !departureDate || !returnDate) {
    return res.status(400).json({
      error: "缺少必填字段: route, departureDate, returnDate",
    });
  }
  if (
    !passengerCount &&
    (!segmentPassengers || segmentPassengers.length === 0)
  ) {
    return res.status(400).json({
      error: "必须提供 passengerCount 或 segmentPassengers",
    });
  }

  const effectivePassengerCount =
    passengerCount || getMaxSegmentPassengers(segmentPassengers);
  const maxSegmentCount = Math.max(
    passengerCount || 0,
    getMaxSegmentPassengers(segmentPassengers),
  );

  const results = [];

  for (const unit of trainUnits) {
    if (!unit.serviceableRoutes.includes(route)) continue;
    if (unit.berthSpec.totalBerths < maxSegmentCount) continue;
    if (formationType && unit.formationType !== formationType) continue;
    if (
      elderlyFriendly !== undefined &&
      unit.elderlyFriendly !== elderlyFriendly
    )
      continue;

    const check = isUnitAvailable(unit, departureDate, returnDate);

    const segmentOccupancy = buildSegmentOccupancy(
      { route, segmentPassengers },
      unit,
    );

    results.push({
      unit: {
        id: unit.id,
        name: unit.name,
        formationType: unit.formationType,
        totalBerths: unit.berthSpec.totalBerths,
        elderlyFriendly: unit.elderlyFriendly,
        currentStatus: unit.status,
      },
      maxSegmentPassengers: maxSegmentCount,
      segmentOccupancy,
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
      passengerCount: effectivePassengerCount,
      segmentPassengers,
      maxSegmentPassengers: maxSegmentCount,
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

  const { maintenanceSchedules, activePlans } = getUnitSchedules(unitId);

  res.json({
    unit: { id: unit.id, name: unit.name, status: unit.status },
    maintenanceSchedules,
    activePlans,
  });
});

module.exports = router;
