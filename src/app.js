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
    version: "1.1.0",
    features:
      "区段运力管理: 支持按沿途区段登记乘车人数、按最大区段占用匹配车组、按区段加权计算上座率",
    endpoints: {
      车组管理: {
        "GET /api/train-units":
          "查询车组列表(支持formationType/elderlyFriendly/status/route筛选)",
        "GET /api/train-units/:id": "查询车组详情(含routeSegments线路区段定义)",
        "POST /api/train-units":
          "新增车组(支持routeSegments字段定义各线路的区段, 如{'成都-昆明':[{from:'成都',to:'西昌'},...]}",
        "PUT /api/train-units/:id": "更新车组(支持更新routeSegments)",
        "DELETE /api/train-units/:id": "删除车组",
      },
      开行计划: {
        "GET /api/operation-plans":
          "查询开行计划列表(支持status/route/trainUnitId筛选)",
        "GET /api/operation-plans/:id":
          "查询计划详情(含maxSegmentPassengers最大区段人数和segmentOccupancy逐段运力占用)",
        "POST /api/operation-plans":
          "新增开行需求(支持segmentPassengers字段登记各区段人数, passengerCount会自动取最大值)",
        "PUT /api/operation-plans/:id": "更新计划(支持更新segmentPassengers)",
        "DELETE /api/operation-plans/:id": "删除计划",
        "POST /api/operation-plans/:id/lock":
          "锁定车组(需求受理→车组锁定, 按最大区段人数校验铺位)",
        "POST /api/operation-plans/:id/release":
          "释放车组(车组锁定→需求受理, 确认后不可)",
        "POST /api/operation-plans/:id/confirm":
          "确认运力(车组锁定→运力确认, 确认后不可改派)",
        "POST /api/operation-plans/:id/depart": "发车(运力确认→发车)",
        "POST /api/operation-plans/:id/return": "回库(发车→回库)",
      },
      智能匹配: {
        "POST /api/matching/match":
          "按线路/日期/区段人数匹配空闲车组(支持segmentPassengers, 按最大区段占用判断铺位)",
        "GET /api/matching/unit/:unitId/schedule": "查询车组排班与检修日程",
      },
      检修管理: {
        "GET /api/maintenance": "查询检修计划列表",
        "POST /api/maintenance": "新增检修计划",
        "DELETE /api/maintenance/:id": "删除检修计划",
      },
      统计报表: {
        "GET /api/statistics/by-unit":
          "按车组统计(按区段加权计算上座率, 支持trainUnitId/month筛选)",
        "GET /api/statistics/by-month":
          "按月统计(按区段加权计算上座率, 支持trainUnitId/year筛选)",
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
