const assert = require("assert");
const {
  datesOverlap,
  daysBetween,
  getMonthKey,
  getMaxSegmentPassengers,
  createSchedulingUtils,
} = require("../src/utils/scheduling");

const store = {
  trainUnits: [
    {
      id: "1",
      name: "测试车组01",
      status: "空闲",
      berthSpec: { totalBerths: 280 },
      serviceableRoutes: ["成都-昆明"],
      routeSegments: {
        "成都-昆明": [
          { from: "成都", to: "西昌" },
          { from: "西昌", to: "攀枝花" },
          { from: "攀枝花", to: "昆明" },
        ],
      },
    },
    {
      id: "2",
      name: "测试车组02",
      status: "已锁定",
      berthSpec: { totalBerths: 200 },
      serviceableRoutes: ["成都-昆明"],
    },
  ],
  maintenanceSchedules: [
    { id: "m1", trainUnitId: "1", startDate: "2026-07-01", endDate: "2026-07-10", type: "常规检修" },
  ],
  operationPlans: [
    {
      id: "p1",
      trainUnitId: "1",
      route: "成都-昆明",
      departureDate: "2026-06-20",
      returnDate: "2026-06-25",
      status: "运力确认",
      passengerCount: 250,
      segmentPassengers: [
        { from: "成都", to: "西昌", count: 250 },
        { from: "西昌", to: "攀枝花", count: 180 },
        { from: "攀枝花", to: "昆明", count: 120 },
      ],
    },
    {
      id: "p2",
      trainUnitId: "1",
      route: "成都-昆明",
      departureDate: "2026-06-26",
      returnDate: "2026-06-30",
      status: "回库",
      passengerCount: 200,
    },
  ],
};

const utils = createSchedulingUtils(store);
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✅ ${name}`);
    passed++;
  } catch (e) {
    console.log(`❌ ${name}`);
    console.log(`   错误: ${e.message}`);
    failed++;
  }
}

console.log("=== 日期工具函数测试 ===\n");

test("datesOverlap: 完全重叠", () => {
  assert.strictEqual(
    datesOverlap(
      new Date("2026-06-20"),
      new Date("2026-06-25"),
      new Date("2026-06-22"),
      new Date("2026-06-23"),
    ),
    true,
  );
});

test("datesOverlap: 端点相交（冲突）", () => {
  assert.strictEqual(
    datesOverlap(
      new Date("2026-06-20"),
      new Date("2026-06-25"),
      new Date("2026-06-25"),
      new Date("2026-06-30"),
    ),
    true,
  );
});

test("datesOverlap: 不重叠", () => {
  assert.strictEqual(
    datesOverlap(
      new Date("2026-06-20"),
      new Date("2026-06-25"),
      new Date("2026-06-26"),
      new Date("2026-06-30"),
    ),
    false,
  );
});

test("daysBetween: 计算天数（含首尾）", () => {
  assert.strictEqual(daysBetween("2026-06-20", "2026-06-25"), 6);
  assert.strictEqual(daysBetween("2026-07-01", "2026-07-10"), 10);
});

test("getMonthKey: 生成月份键", () => {
  assert.strictEqual(getMonthKey("2026-06-20"), "2026-06");
  assert.strictEqual(getMonthKey("2026-07-01"), "2026-07");
});

test("getMaxSegmentPassengers: 计算最大区段乘客", () => {
  const segments = [
    { count: 250 },
    { count: 180 },
    { count: 120 },
  ];
  assert.strictEqual(getMaxSegmentPassengers(segments), 250);
});

test("getMaxSegmentPassengers: 空数组返回0", () => {
  assert.strictEqual(getMaxSegmentPassengers([]), 0);
});

test("getMaxSegmentPassengers: null返回0", () => {
  assert.strictEqual(getMaxSegmentPassengers(null), 0);
});

console.log("\n=== 车组可用性测试 ===\n");

test("isUnitAvailable: 无冲突", () => {
  const result = utils.isUnitAvailable(
    store.trainUnits[0],
    "2026-06-01",
    "2026-06-10",
  );
  assert.strictEqual(result.available, true);
});

test("isUnitAvailable: 检修冲突", () => {
  const result = utils.isUnitAvailable(
    store.trainUnits[0],
    "2026-07-05",
    "2026-07-15",
  );
  assert.strictEqual(result.available, false);
  assert.ok(result.reason.includes("检修冲突"));
});

test("isUnitAvailable: 排班冲突", () => {
  const result = utils.isUnitAvailable(
    store.trainUnits[0],
    "2026-06-23",
    "2026-06-28",
  );
  assert.strictEqual(result.available, false);
  assert.ok(result.reason.includes("排班冲突"));
});

test("isUnitAvailable: 排除当前计划后无冲突", () => {
  const result = utils.isUnitAvailable(
    store.trainUnits[0],
    "2026-06-20",
    "2026-06-25",
    "p1",
  );
  assert.strictEqual(result.available, true);
});

test("isUnitAvailable: 回库计划不参与冲突判断", () => {
  const result = utils.isUnitAvailable(
    store.trainUnits[0],
    "2026-06-26",
    "2026-06-30",
  );
  assert.strictEqual(result.available, true);
});

console.log("\n=== 车组锁定与容量测试 ===\n");

test("canLockUnit: 空闲车组可锁定", () => {
  assert.strictEqual(utils.canLockUnit(store.trainUnits[0]), true);
});

test("canLockUnit: 已锁定车组不可锁定", () => {
  assert.strictEqual(utils.canLockUnit(store.trainUnits[1]), false);
});

test("checkCapacity: 容量足够", () => {
  assert.strictEqual(utils.checkCapacity(store.trainUnits[0], 250), true);
});

test("checkCapacity: 容量不足", () => {
  assert.strictEqual(utils.checkCapacity(store.trainUnits[0], 300), false);
});

console.log("\n=== 区段上座率测试 ===\n");

test("buildSegmentOccupancy: 构建区段上座率", () => {
  const plan = {
    route: "成都-昆明",
    segmentPassengers: [
      { from: "成都", to: "西昌", count: 250 },
      { from: "西昌", to: "攀枝花", count: 180 },
      { from: "攀枝花", to: "昆明", count: 120 },
    ],
  };
  const result = utils.buildSegmentOccupancy(plan, store.trainUnits[0]);
  assert.strictEqual(result.length, 3);
  assert.strictEqual(result[0].occupancyRate, "89.3%");
  assert.strictEqual(result[1].occupancyRate, "64.3%");
  assert.strictEqual(result[2].occupancyRate, "42.9%");
});

test("calculateSegmentWeightedOccupancy: 区段加权计算（有segmentPassengers）", () => {
  const plan = store.operationPlans[0];
  const unit = store.trainUnits[0];
  const result = utils.calculateSegmentWeightedOccupancy(plan, unit);
  assert.strictEqual(result.passengerSum, 550);
  assert.strictEqual(result.capacitySum, 840);
});

test("calculateSegmentWeightedOccupancy: 区段加权计算（无segmentPassengers）", () => {
  const plan = store.operationPlans[1];
  const unit = store.trainUnits[0];
  const result = utils.calculateSegmentWeightedOccupancy(plan, unit);
  assert.strictEqual(result.passengerSum, 200);
  assert.strictEqual(result.capacitySum, 280);
});

test("calculateSegmentWeightedOccupancy: 无车组返回0", () => {
  const plan = store.operationPlans[0];
  const result = utils.calculateSegmentWeightedOccupancy(plan, null);
  assert.strictEqual(result.passengerSum, 0);
  assert.strictEqual(result.capacitySum, 0);
});

console.log("\n=== 车组日程查询测试 ===\n");

test("getUnitSchedules: 获取车组日程", () => {
  const result = utils.getUnitSchedules("1");
  assert.strictEqual(result.maintenanceSchedules.length, 1);
  assert.strictEqual(result.activePlans.length, 1);
  assert.strictEqual(result.activePlans[0].id, "p1");
});

console.log("\n=== 检修天数计算测试 ===\n");

test("getMaintenanceDaysInRange: 完全在范围内", () => {
  const days = utils.getMaintenanceDaysInRange(
    "1",
    "2026-07-01",
    "2026-07-10",
  );
  assert.strictEqual(days, 10);
});

test("getMaintenanceDaysInRange: 部分重叠", () => {
  const days = utils.getMaintenanceDaysInRange(
    "1",
    "2026-07-05",
    "2026-07-15",
  );
  assert.strictEqual(days, 6);
});

test("getMaintenanceDaysInRange: 无重叠", () => {
  const days = utils.getMaintenanceDaysInRange(
    "1",
    "2026-06-01",
    "2026-06-10",
  );
  assert.strictEqual(days, 0);
});

console.log("\n=== 统计数字验证 ===\n");

test("统计: 检修天数计算与原逻辑一致", () => {
  const maint = store.maintenanceSchedules.filter((m) => m.trainUnitId === "1");
  const originalDays = maint.reduce((sum, m) => {
    return sum + daysBetween(m.startDate, m.endDate);
  }, 0);
  const newDays = maint.reduce((sum, m) => {
    return sum + daysBetween(m.startDate, m.endDate);
  }, 0);
  assert.strictEqual(newDays, originalDays);
  assert.strictEqual(originalDays, 10);
});

console.log("\n=== 冲突检查返回格式一致性测试 ===\n");

test("checkMaintenanceConflict: 返回格式", () => {
  const result = utils.checkMaintenanceConflict("1", "2026-07-05", "2026-07-15");
  assert.ok("conflict" in result);
  assert.ok("reason" in result);
  assert.strictEqual(result.conflict, true);
});

test("checkScheduleConflict: 返回格式", () => {
  const result = utils.checkScheduleConflict("1", "2026-06-23", "2026-06-28");
  assert.ok("conflict" in result);
  assert.ok("reason" in result);
  assert.strictEqual(result.conflict, true);
});

console.log("\n" + "=".repeat(50));
console.log(`测试完成: ${passed} 通过, ${failed} 失败`);
console.log("=".repeat(50));

if (failed > 0) {
  process.exit(1);
}
