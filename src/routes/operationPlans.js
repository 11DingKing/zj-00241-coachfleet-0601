const express = require("express");
const { operationPlans, trainUnits, nextId } = require("../store");

const VALID_STATUSES = ["需求受理", "车组锁定", "运力确认", "发车", "回库"];

function getMaxSegmentPassengers(segmentPassengers) {
  if (!segmentPassengers || segmentPassengers.length === 0) return 0;
  return Math.max(...segmentPassengers.map((s) => s.count));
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

const router = express.Router();

router.get("/", (req, res) => {
  const { status, route, trainUnitId } = req.query;
  let result = [...operationPlans];
  if (status) result = result.filter((p) => p.status === status);
  if (route) result = result.filter((p) => p.route === route);
  if (trainUnitId) result = result.filter((p) => p.trainUnitId === trainUnitId);
  res.json(result);
});

router.get("/:id", (req, res) => {
  const plan = operationPlans.find((p) => p.id === req.params.id);
  if (!plan) return res.status(404).json({ error: "开行计划不存在" });
  const unit = plan.trainUnitId
    ? trainUnits.find((u) => u.id === plan.trainUnitId)
    : null;
  const segmentOccupancy = buildSegmentOccupancy(plan, unit);
  const maxSegmentPassengers = getMaxSegmentPassengers(plan.segmentPassengers);
  res.json({
    ...plan,
    maxSegmentPassengers,
    segmentOccupancy,
  });
});

router.post("/", (req, res) => {
  const {
    route,
    departureDate,
    returnDate,
    passengerCount,
    segmentPassengers,
    trainUnitId,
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
  const finalPassengerCount =
    passengerCount || getMaxSegmentPassengers(segmentPassengers);
  const plan = {
    id: nextId(),
    trainUnitId: trainUnitId || null,
    route,
    departureDate,
    returnDate,
    passengerCount: finalPassengerCount,
    segmentPassengers: segmentPassengers || [],
    status: "需求受理",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  operationPlans.push(plan);
  res.status(201).json(plan);
});

router.put("/:id", (req, res) => {
  const plan = operationPlans.find((p) => p.id === req.params.id);
  if (!plan) return res.status(404).json({ error: "开行计划不存在" });
  const {
    route,
    departureDate,
    returnDate,
    passengerCount,
    segmentPassengers,
  } = req.body;
  if (route !== undefined) plan.route = route;
  if (departureDate !== undefined) plan.departureDate = departureDate;
  if (returnDate !== undefined) plan.returnDate = returnDate;
  if (segmentPassengers !== undefined) {
    plan.segmentPassengers = segmentPassengers;
    plan.passengerCount = getMaxSegmentPassengers(segmentPassengers);
  }
  if (passengerCount !== undefined && segmentPassengers === undefined) {
    plan.passengerCount = passengerCount;
  }
  plan.updatedAt = new Date().toISOString();
  res.json(plan);
});

router.delete("/:id", (req, res) => {
  const idx = operationPlans.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "开行计划不存在" });
  const [removed] = operationPlans.splice(idx, 1);
  res.json(removed);
});

router.post("/:id/lock", (req, res) => {
  const plan = operationPlans.find((p) => p.id === req.params.id);
  if (!plan) return res.status(404).json({ error: "开行计划不存在" });
  if (plan.status !== "需求受理") {
    return res.status(400).json({
      error: `当前状态为"${plan.status}"，只能从"需求受理"状态锁定车组`,
    });
  }
  const { trainUnitId } = req.body;
  if (!trainUnitId) return res.status(400).json({ error: "必须指定车组ID" });
  const unit = trainUnits.find((u) => u.id === trainUnitId);
  if (!unit) return res.status(404).json({ error: "车组不存在" });
  if (unit.status !== "空闲") {
    return res
      .status(409)
      .json({ error: `车组当前状态为"${unit.status}"，不可锁定` });
  }
  const maxPassengers = Math.max(
    plan.passengerCount,
    getMaxSegmentPassengers(plan.segmentPassengers),
  );
  if (unit.berthSpec.totalBerths < maxPassengers) {
    return res.status(409).json({
      error: `车组铺位不足: 最大区段人数 ${maxPassengers} 人，车组总铺位 ${unit.berthSpec.totalBerths} 个`,
    });
  }
  plan.trainUnitId = trainUnitId;
  plan.status = "车组锁定";
  plan.updatedAt = new Date().toISOString();
  unit.status = "已锁定";
  res.json(plan);
});

router.post("/:id/release", (req, res) => {
  const plan = operationPlans.find((p) => p.id === req.params.id);
  if (!plan) return res.status(404).json({ error: "开行计划不存在" });
  if (plan.status !== "车组锁定") {
    return res
      .status(400)
      .json({ error: `当前状态为"${plan.status}"，只有"车组锁定"状态可释放` });
  }
  const unit = trainUnits.find((u) => u.id === plan.trainUnitId);
  if (unit) unit.status = "空闲";
  plan.trainUnitId = null;
  plan.status = "需求受理";
  plan.updatedAt = new Date().toISOString();
  res.json(plan);
});

router.post("/:id/confirm", (req, res) => {
  const plan = operationPlans.find((p) => p.id === req.params.id);
  if (!plan) return res.status(404).json({ error: "开行计划不存在" });
  if (plan.status !== "车组锁定") {
    return res.status(400).json({
      error: `当前状态为"${plan.status}"，只能从"车组锁定"状态确认运力`,
    });
  }
  plan.status = "运力确认";
  plan.updatedAt = new Date().toISOString();
  res.json(plan);
});

router.post("/:id/depart", (req, res) => {
  const plan = operationPlans.find((p) => p.id === req.params.id);
  if (!plan) return res.status(404).json({ error: "开行计划不存在" });
  if (plan.status !== "运力确认") {
    return res
      .status(400)
      .json({ error: `当前状态为"${plan.status}"，只能从"运力确认"状态发车` });
  }
  plan.status = "发车";
  plan.updatedAt = new Date().toISOString();
  const unit = trainUnits.find((u) => u.id === plan.trainUnitId);
  if (unit) unit.status = "运行中";
  res.json(plan);
});

router.post("/:id/return", (req, res) => {
  const plan = operationPlans.find((p) => p.id === req.params.id);
  if (!plan) return res.status(404).json({ error: "开行计划不存在" });
  if (plan.status !== "发车") {
    return res
      .status(400)
      .json({ error: `当前状态为"${plan.status}"，只能从"发车"状态回库` });
  }
  plan.status = "回库";
  plan.updatedAt = new Date().toISOString();
  const unit = trainUnits.find((u) => u.id === plan.trainUnitId);
  if (unit) unit.status = "空闲";
  res.json(plan);
});

module.exports = router;
