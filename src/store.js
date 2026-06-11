let _id = 0;
const nextId = () => String(++_id);

const trainUnits = [];
const maintenanceSchedules = [];
const operationPlans = [];

function resetId() {
  _id = 0;
}

function seed() {
  resetId();

  trainUnits.length = 0;
  maintenanceSchedules.length = 0;
  operationPlans.length = 0;

  const units = [
    {
      name: "银发旅居01号",
      formationType: "银发旅居",
      berthSpec: {
        totalBerths: 280,
        berthTypes: [
          { name: "软卧下", count: 80 },
          { name: "软卧上", count: 80 },
          { name: "硬卧下", count: 60 },
          { name: "硬卧上", count: 60 },
        ],
      },
      elderlyFriendly: true,
      serviceableRoutes: ["成都-昆明", "成都-大理", "重庆-丽江"],
      status: "空闲",
    },
    {
      name: "银发旅居02号",
      formationType: "银发旅居",
      berthSpec: {
        totalBerths: 260,
        berthTypes: [
          { name: "软卧下", count: 70 },
          { name: "软卧上", count: 70 },
          { name: "硬卧下", count: 60 },
          { name: "硬卧上", count: 60 },
        ],
      },
      elderlyFriendly: true,
      serviceableRoutes: ["北京-哈尔滨", "北京-满洲里", "沈阳-漠河"],
      status: "空闲",
    },
    {
      name: "研学专列01号",
      formationType: "研学专列",
      berthSpec: {
        totalBerths: 400,
        berthTypes: [
          { name: "硬卧下", count: 150 },
          { name: "硬卧上", count: 150 },
          { name: "硬座", count: 100 },
        ],
      },
      elderlyFriendly: false,
      serviceableRoutes: ["西安-敦煌", "西安-银川", "兰州-嘉峪关"],
      status: "空闲",
    },
    {
      name: "研学专列02号",
      formationType: "研学专列",
      berthSpec: {
        totalBerths: 380,
        berthTypes: [
          { name: "硬卧下", count: 140 },
          { name: "硬卧上", count: 140 },
          { name: "硬座", count: 100 },
        ],
      },
      elderlyFriendly: false,
      serviceableRoutes: ["南京-黄山", "杭州-武夷山", "上海-庐山"],
      status: "空闲",
    },
    {
      name: "主题观光01号",
      formationType: "主题观光",
      berthSpec: {
        totalBerths: 200,
        berthTypes: [
          { name: "豪华包厢", count: 20 },
          { name: "软卧下", count: 60 },
          { name: "软卧上", count: 60 },
          { name: "观景座", count: 60 },
        ],
      },
      elderlyFriendly: true,
      serviceableRoutes: ["拉萨-林芝", "西宁-格尔木", "昆明-香格里拉"],
      status: "空闲",
    },
    {
      name: "主题观光02号",
      formationType: "主题观光",
      berthSpec: {
        totalBerths: 220,
        berthTypes: [
          { name: "豪华包厢", count: 24 },
          { name: "软卧下", count: 66 },
          { name: "软卧上", count: 66 },
          { name: "观景座", count: 64 },
        ],
      },
      elderlyFriendly: true,
      serviceableRoutes: ["广州-桂林", "南宁-张家界", "长沙-凤凰古城"],
      status: "空闲",
    },
  ];

  units.forEach((u) => {
    const id = nextId();
    trainUnits.push({ id, ...u });
  });

  const maintenances = [
    {
      trainUnitId: "1",
      startDate: "2026-07-01",
      endDate: "2026-07-10",
      type: "常规检修",
    },
    {
      trainUnitId: "3",
      startDate: "2026-08-01",
      endDate: "2026-08-15",
      type: "大修",
    },
    {
      trainUnitId: "5",
      startDate: "2026-07-20",
      endDate: "2026-07-28",
      type: "常规检修",
    },
  ];

  maintenances.forEach((m) => {
    const id = nextId();
    maintenanceSchedules.push({ id, ...m });
  });

  const plans = [
    {
      trainUnitId: "1",
      route: "成都-昆明",
      departureDate: "2026-06-20",
      returnDate: "2026-06-25",
      passengerCount: 250,
      status: "运力确认",
      createdAt: "2026-06-01T08:00:00Z",
      updatedAt: "2026-06-05T10:00:00Z",
    },
    {
      trainUnitId: "3",
      route: "西安-敦煌",
      departureDate: "2026-07-05",
      returnDate: "2026-07-10",
      passengerCount: 360,
      status: "需求受理",
      createdAt: "2026-06-08T09:00:00Z",
      updatedAt: "2026-06-08T09:00:00Z",
    },
    {
      trainUnitId: null,
      route: "广州-桂林",
      departureDate: "2026-07-15",
      returnDate: "2026-07-19",
      passengerCount: 180,
      status: "需求受理",
      createdAt: "2026-06-10T14:00:00Z",
      updatedAt: "2026-06-10T14:00:00Z",
    },
  ];

  plans.forEach((p) => {
    const id = nextId();
    operationPlans.push({ id, ...p });
  });

  trainUnits[0].status = "已锁定";
}

seed();

module.exports = {
  trainUnits,
  maintenanceSchedules,
  operationPlans,
  nextId,
  seed,
};
