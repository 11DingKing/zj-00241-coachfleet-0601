const express = require("express");
const { trainUnits, nextId } = require("../store");

const router = express.Router();

router.get("/", (req, res) => {
  const { formationType, elderlyFriendly, status, route } = req.query;
  let result = [...trainUnits];
  if (formationType)
    result = result.filter((u) => u.formationType === formationType);
  if (elderlyFriendly !== undefined)
    result = result.filter(
      (u) => u.elderlyFriendly === (elderlyFriendly === "true"),
    );
  if (status) result = result.filter((u) => u.status === status);
  if (route) result = result.filter((u) => u.serviceableRoutes.includes(route));
  res.json(result);
});

router.get("/:id", (req, res) => {
  const unit = trainUnits.find((u) => u.id === req.params.id);
  if (!unit) return res.status(404).json({ error: "车组不存在" });
  res.json(unit);
});

router.post("/", (req, res) => {
  const {
    name,
    formationType,
    berthSpec,
    elderlyFriendly,
    serviceableRoutes,
    routeSegments,
  } = req.body;
  if (!name || !formationType || !berthSpec || !serviceableRoutes) {
    return res.status(400).json({
      error: "缺少必填字段: name, formationType, berthSpec, serviceableRoutes",
    });
  }
  const unit = {
    id: nextId(),
    name,
    formationType,
    berthSpec,
    elderlyFriendly: elderlyFriendly || false,
    serviceableRoutes,
    routeSegments: routeSegments || {},
    status: "空闲",
  };
  trainUnits.push(unit);
  res.status(201).json(unit);
});

router.put("/:id", (req, res) => {
  const idx = trainUnits.findIndex((u) => u.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "车组不存在" });
  const unit = trainUnits[idx];
  const {
    name,
    formationType,
    berthSpec,
    elderlyFriendly,
    serviceableRoutes,
    routeSegments,
    status,
  } = req.body;
  if (name !== undefined) unit.name = name;
  if (formationType !== undefined) unit.formationType = formationType;
  if (berthSpec !== undefined) unit.berthSpec = berthSpec;
  if (elderlyFriendly !== undefined) unit.elderlyFriendly = elderlyFriendly;
  if (serviceableRoutes !== undefined)
    unit.serviceableRoutes = serviceableRoutes;
  if (routeSegments !== undefined) unit.routeSegments = routeSegments;
  if (status !== undefined) unit.status = status;
  res.json(unit);
});

router.delete("/:id", (req, res) => {
  const idx = trainUnits.findIndex((u) => u.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "车组不存在" });
  const [removed] = trainUnits.splice(idx, 1);
  res.json(removed);
});

module.exports = router;
