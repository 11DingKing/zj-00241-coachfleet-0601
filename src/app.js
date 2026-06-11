const express = require("express");
const { maintenanceSchedules, nextId } = require("./store");
const trainUnitsRouter = require("./routes/trainUnits");
const operationPlansRouter = require("./routes/operationPlans");
const matchingRouter = require("./routes/matching");
const statisticsRouter = require("./routes/statistics");

const app = express();
const PORT = process.env.PORT || 3200;

app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    service: "铁路旅游列车专用车组调度系统",
    version: "1.0.0",
    endpoints: {
      车组管理: {
        "GET /api/train-units":
          "查询车组列表(支持formationType/elderlyFriendly/status/route筛选)",
        "GET /api/train-units/:id": "查询车组详情",
        "POST /api/train-units": "新增车组",
        "PUT /api/train-units/:id": "更新车组",
        "DELETE /api/train-units/:id": "删除车组",
      },
      开行计划: {
        "GET /api/operation-plans":
          "查询开行计划列表(支持status/route/trainUnitId筛选)",
        "GET /api/operation-plans/:id": "查询计划详情",
        "POST /api/operation-plans": "新增开行需求",
        "PUT /api/operation-plans/:id": "更新计划",
        "DELETE /api/operation-plans/:id": "删除计划",
        "POST /api/operation-plans/:id/lock": "锁定车组(需求受理→车组锁定)",
        "POST /api/operation-plans/:id/release":
          "释放车组(车组锁定→需求受理, 确认后不可)",
        "POST /api/operation-plans/:id/confirm":
          "确认运力(车组锁定→运力确认, 确认后不可改派)",
        "POST /api/operation-plans/:id/depart": "发车(运力确认→发车)",
        "POST /api/operation-plans/:id/return": "回库(发车→回库)",
      },
      智能匹配: {
        "POST /api/matching/match": "按线路/日期/人数匹配空闲车组",
        "GET /api/matching/unit/:unitId/schedule": "查询车组排班与检修日程",
      },
      检修管理: {
        "GET /api/maintenance": "查询检修计划列表",
        "POST /api/maintenance": "新增检修计划",
        "DELETE /api/maintenance/:id": "删除检修计划",
      },
      统计报表: {
        "GET /api/statistics/by-unit": "按车组统计(支持trainUnitId/month筛选)",
        "GET /api/statistics/by-month": "按月统计(支持trainUnitId/year筛选)",
        "GET /api/statistics/overview": "总览统计",
      },
    },
  });
});

app.use("/api/train-units", trainUnitsRouter);
app.use("/api/operation-plans", operationPlansRouter);
app.use("/api/matching", matchingRouter);
app.use("/api/statistics", statisticsRouter);

app.get("/api/maintenance", (req, res) => {
  const { trainUnitId } = req.query;
  let result = [...maintenanceSchedules];
  if (trainUnitId) result = result.filter((m) => m.trainUnitId === trainUnitId);
  res.json(result);
});

app.post("/api/maintenance", (req, res) => {
  const { trainUnitId, startDate, endDate, type } = req.body;
  if (!trainUnitId || !startDate || !endDate || !type) {
    return res
      .status(400)
      .json({ error: "缺少必填字段: trainUnitId, startDate, endDate, type" });
  }
  const schedule = { id: nextId(), trainUnitId, startDate, endDate, type };
  maintenanceSchedules.push(schedule);
  res.status(201).json(schedule);
});

app.delete("/api/maintenance/:id", (req, res) => {
  const idx = maintenanceSchedules.findIndex((m) => m.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "检修计划不存在" });
  const [removed] = maintenanceSchedules.splice(idx, 1);
  res.json(removed);
});

app.use((err, req, res, _next) => {
  console.error(err.stack);
  res.status(500).json({ error: "服务内部错误" });
});

app.listen(PORT, () => {
  console.log(`铁路旅游列车专用车组调度系统已启动: http://localhost:${PORT}`);
  console.log(`API文档: http://localhost:${PORT}/`);
});
