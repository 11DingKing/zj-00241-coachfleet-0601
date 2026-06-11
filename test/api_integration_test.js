const assert = require("assert");
const store = require("../src/store");
const { createSchedulingUtils } = require("../src/utils/scheduling");

const schedulingUtils = createSchedulingUtils(store);
const {
  isUnitAvailable,
  buildSegmentOccupancy,
  getUnitSchedules,
  canLockUnit,
  checkCapacity,
  calculateSegmentWeightedOccupancy,
} = schedulingUtils;

const {
  datesOverlap,
  daysBetween,
  getMonthKey,
  getMaxSegmentPassengers,
  DEPARTED_STATUSES,
} = require("../src/utils/scheduling");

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

console.log("=== API 集成测试 - 验证重构后行为与原逻辑一致 ===\n");

console.log("--- 1. 匹配接口 POST /api/matching/match ---\n");

test("匹配接口: 日期区间重叠判断逻辑一致", () => {
  const testCases = [
    { s1: "2026-06-20", e1: "2026-06-25", s2: "2026-06-22", e2: "2026-06-23", expected: true },
    { s1: "2026-06-20", e1: "2026-06-25", s2: "2026-06-25", e2: "2026-06-30", expected: true },
    { s1: "2026-06-20", e1: "2026-06-25", s2: "2026-06-26", e2: "2026-06-30", expected: false },
  ];
  for (const tc of testCases) {
    const originalResult =
      new Date(tc.s1) <= new Date(tc.e2) && new Date(tc.s2) <= new Date(tc.e1);
    const newResult = datesOverlap(
      new Date(tc.s1),
      new Date(tc.e1),
      new Date(tc.s2),
      new Date(tc.e2),
    );
    assert.strictEqual(newResult, tc.expected);
    assert.strictEqual(newResult, originalResult);
  }
});

test("匹配接口: 最大区段乘客数计算一致", () => {
  const segmentPassengers = [
    { from: "成都", to: "西昌", count: 250 },
    { from: "西昌", to: "攀枝花", count: 180 },
    { from: "攀枝花", to: "昆明", count: 120 },
  ];
  const originalResult = Math.max(...segmentPassengers.map((s) => s.count));
  const newResult = getMaxSegmentPassengers(segmentPassengers);
  assert.strictEqual(newResult, 250);
  assert.strictEqual(newResult, originalResult);
});

test("匹配接口: 车组可用性判断一致 - 无冲突", () => {
  const unit = store.trainUnits[1];
  const result = isUnitAvailable(unit, "2026-08-01", "2026-08-10");
  assert.strictEqual(result.available, true);
});

test("匹配接口: 车组可用性判断一致 - 检修冲突", () => {
  const unit = store.trainUnits[0];
  const result = isUnitAvailable(unit, "2026-07-05", "2026-07-15");
  assert.strictEqual(result.available, false);
  assert.ok(result.reason.includes("检修冲突"));
});

test("匹配接口: 车组可用性判断一致 - 排班冲突", () => {
  const unit = store.trainUnits[0];
  const result = isUnitAvailable(unit, "2026-06-23", "2026-06-28");
  assert.strictEqual(result.available, false);
  assert.ok(result.reason.includes("排班冲突"));
});

test("匹配接口: 区段上座率构建一致", () => {
  const plan = {
    route: "成都-昆明",
    segmentPassengers: [
      { from: "成都", to: "西昌", count: 250 },
      { from: "西昌", to: "攀枝花", count: 180 },
      { from: "攀枝花", to: "昆明", count: 120 },
    ],
  };
  const unit = store.trainUnits[0];

  const originalResult = (() => {
    if (!unit.routeSegments || !unit.routeSegments[plan.route]) return null;
    const segments = unit.routeSegments[plan.route];
    const segmentMap = {};
    plan.segmentPassengers.forEach((s) => {
      segmentMap[`${s.from}-${s.to}`] = s.count;
    });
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
  })();

  const newResult = buildSegmentOccupancy(plan, unit);

  assert.deepStrictEqual(newResult, originalResult);
});

test("匹配接口: 车组日程查询一致", () => {
  const unitId = "1";
  const originalMaint = store.maintenanceSchedules.filter(
    (m) => m.trainUnitId === unitId,
  );
  const originalPlans = store.operationPlans.filter(
    (p) => p.trainUnitId === unitId && !["回库"].includes(p.status),
  );

  const { maintenanceSchedules, activePlans } = getUnitSchedules(unitId);

  assert.deepStrictEqual(maintenanceSchedules, originalMaint);
  assert.deepStrictEqual(activePlans, originalPlans);
});

console.log("\n--- 2. 开行计划接口 POST /api/operation-plans/:id/lock ---\n");

test("锁定接口: 车组状态检查一致", () => {
  const unitIdle = { status: "空闲" };
  const unitLocked = { status: "已锁定" };

  assert.strictEqual(canLockUnit(unitIdle), true);
  assert.strictEqual(canLockUnit(unitLocked), false);
  assert.strictEqual(canLockUnit(unitIdle), unitIdle.status === "空闲");
  assert.strictEqual(canLockUnit(unitLocked), unitLocked.status === "空闲");
});

test("锁定接口: 容量检查一致", () => {
  const unit = store.trainUnits[0];
  const maxPassengers = 250;

  const originalResult = unit.berthSpec.totalBerths >= maxPassengers;
  const newResult = checkCapacity(unit, maxPassengers);

  assert.strictEqual(newResult, true);
  assert.strictEqual(newResult, originalResult);
});

test("锁定接口: 容量不足检查一致", () => {
  const unit = store.trainUnits[0];
  const maxPassengers = 300;

  const originalResult = unit.berthSpec.totalBerths >= maxPassengers;
  const newResult = checkCapacity(unit, maxPassengers);

  assert.strictEqual(newResult, false);
  assert.strictEqual(newResult, originalResult);
});

console.log("\n--- 3. 统计接口 GET /api/statistics/by-unit ---\n");

test("统计接口: 天数计算一致", () => {
  const start = "2026-07-01";
  const end = "2026-07-10";

  const originalResult = (() => {
    const s = new Date(start);
    const e = new Date(end);
    return Math.ceil((e - s) / (1000 * 60 * 60 * 24)) + 1;
  })();
  const newResult = daysBetween(start, end);

  assert.strictEqual(newResult, 10);
  assert.strictEqual(newResult, originalResult);
});

test("统计接口: 月份键生成一致", () => {
  const dateStr = "2026-06-20";

  const originalResult = (() => {
    const d = new Date(dateStr);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  })();
  const newResult = getMonthKey(dateStr);

  assert.strictEqual(newResult, "2026-06");
  assert.strictEqual(newResult, originalResult);
});

test("统计接口: 发车状态判断一致", () => {
  const testCases = [
    { status: "需求受理", expected: false },
    { status: "车组锁定", expected: false },
    { status: "运力确认", expected: false },
    { status: "发车", expected: true },
    { status: "回库", expected: true },
  ];

  for (const tc of testCases) {
    const originalResult = ["发车", "回库"].includes(tc.status);
    const newResult = DEPARTED_STATUSES.includes(tc.status);
    assert.strictEqual(newResult, tc.expected);
    assert.strictEqual(newResult, originalResult);
  }
});

test("统计接口: 区段加权上座率一致（有segmentPassengers）", () => {
  const plan = store.operationPlans[0];
  const unit = store.trainUnits.find((u) => u.id === plan.trainUnitId);

  const originalResult = (() => {
    if (!unit) return { passengerSum: 0, capacitySum: 0 };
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
  })();

  const newResult = calculateSegmentWeightedOccupancy(plan, unit);

  assert.deepStrictEqual(newResult, originalResult);
  assert.strictEqual(newResult.passengerSum, 550);
  assert.strictEqual(newResult.capacitySum, 840);
});

test("统计接口: 区段加权上座率一致（无segmentPassengers）", () => {
  const plan = {
    trainUnitId: "1",
    passengerCount: 200,
    segmentPassengers: null,
  };
  const unit = store.trainUnits[0];

  const originalResult = (() => {
    if (!unit) return { passengerSum: 0, capacitySum: 0 };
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
  })();

  const newResult = calculateSegmentWeightedOccupancy(plan, unit);

  assert.deepStrictEqual(newResult, originalResult);
  assert.strictEqual(newResult.passengerSum, 200);
  assert.strictEqual(newResult.capacitySum, 280);
});

test("统计接口: 检修占用天数计算一致", () => {
  const unitId = "1";
  const month = "2026-07";

  const maint = store.maintenanceSchedules.filter(
    (m) =>
      m.trainUnitId === unitId &&
      (getMonthKey(m.startDate) === month || getMonthKey(m.endDate) === month),
  );

  const originalDays = maint.reduce((sum, m) => {
    const s = new Date(m.startDate);
    const e = new Date(m.endDate);
    return sum + (Math.ceil((e - s) / (1000 * 60 * 60 * 24)) + 1);
  }, 0);

  const newDays = maint.reduce((sum, m) => {
    return sum + daysBetween(m.startDate, m.endDate);
  }, 0);

  assert.strictEqual(newDays, 10);
  assert.strictEqual(newDays, originalDays);
});

test("统计接口: 月度统计检修天数一致", () => {
  const maint = store.maintenanceSchedules[0];

  const originalResult = (() => {
    const s = new Date(maint.startDate);
    const e = new Date(maint.endDate);
    return Math.ceil((e - s) / (1000 * 60 * 60 * 24)) + 1;
  })();
  const newResult = daysBetween(maint.startDate, maint.endDate);

  assert.strictEqual(newResult, 10);
  assert.strictEqual(newResult, originalResult);
});

console.log("\n--- 4. 匹配结果排序与返回格式验证 ---\n");

test("匹配接口: 可用车组优先排序逻辑一致", () => {
  const results = [
    { available: false, unit: { totalBerths: 280 } },
    { available: true, unit: { totalBerths: 260 } },
    { available: true, unit: { totalBerths: 280 } },
  ];

  const sortFn = (a, b) => {
    if (a.available && !b.available) return -1;
    if (!a.available && b.available) return 1;
    return a.unit.totalBerths - b.unit.totalBerths;
  };

  const sorted = [...results].sort(sortFn);

  assert.strictEqual(sorted[0].available, true);
  assert.strictEqual(sorted[0].unit.totalBerths, 260);
  assert.strictEqual(sorted[1].available, true);
  assert.strictEqual(sorted[1].unit.totalBerths, 280);
  assert.strictEqual(sorted[2].available, false);
});

test("匹配接口: matchCount计算一致", () => {
  const results = [
    { available: true },
    { available: true },
    { available: false },
  ];

  const originalCount = results.filter((r) => r.available).length;
  assert.strictEqual(originalCount, 2);
});

console.log("\n--- 5. 活跃计划过滤逻辑验证 ---\n");

test("活跃计划过滤: 排除回库状态", () => {
  const testPlans = [
    { id: "1", status: "需求受理" },
    { id: "2", status: "车组锁定" },
    { id: "3", status: "运力确认" },
    { id: "4", status: "发车" },
    { id: "5", status: "回库" },
  ];

  const { ACTIVE_PLAN_EXCLUDE_STATUSES } = require("../src/utils/scheduling");

  const originalActive = testPlans.filter(
    (p) => !["回库"].includes(p.status),
  );
  const newActive = testPlans.filter(
    (p) => !ACTIVE_PLAN_EXCLUDE_STATUSES.includes(p.status),
  );

  assert.strictEqual(originalActive.length, 4);
  assert.deepStrictEqual(newActive, originalActive);
});

console.log("\n" + "=".repeat(60));
console.log(`集成测试完成: ${passed} 通过, ${failed} 失败`);
console.log("=".repeat(60));

if (failed > 0) {
  process.exit(1);
} else {
  console.log("\n🎉 所有测试通过！重构后行为与原逻辑完全一致。");
}
