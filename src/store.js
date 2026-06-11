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
      routeSegments: {
        "成都-昆明": [
          { from: "成都", to: "西昌" },
          { from: "西昌", to: "攀枝花" },
          { from: "攀枝花", to: "昆明" },
        ],
        "成都-大理": [
          { from: "成都", to: "西昌" },
          { from: "西昌", to: "攀枝花" },
          { from: "攀枝花", to: "楚雄" },
          { from: "楚雄", to: "大理" },
        ],
        "重庆-丽江": [
          { from: "重庆", to: "宜宾" },
          { from: "宜宾", to: "西昌" },
          { from: "西昌", to: "攀枝花" },
          { from: "攀枝花", to: "丽江" },
        ],
      },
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
      routeSegments: {
        "北京-哈尔滨": [
          { from: "北京", to: "沈阳" },
          { from: "沈阳", to: "长春" },
          { from: "长春", to: "哈尔滨" },
        ],
        "北京-满洲里": [
          { from: "北京", to: "通辽" },
          { from: "通辽", to: "乌兰浩特" },
          { from: "乌兰浩特", to: "满洲里" },
        ],
        "沈阳-漠河": [
          { from: "沈阳", to: "长春" },
          { from: "长春", to: "哈尔滨" },
          { from: "哈尔滨", to: "齐齐哈尔" },
          { from: "齐齐哈尔", to: "漠河" },
        ],
      },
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
      routeSegments: {
        "西安-敦煌": [
          { from: "西安", to: "宝鸡" },
          { from: "宝鸡", to: "兰州" },
          { from: "兰州", to: "武威" },
          { from: "武威", to: "张掖" },
          { from: "张掖", to: "嘉峪关" },
          { from: "嘉峪关", to: "敦煌" },
        ],
        "西安-银川": [
          { from: "西安", to: "延安" },
          { from: "延安", to: "榆林" },
          { from: "榆林", to: "银川" },
        ],
        "兰州-嘉峪关": [
          { from: "兰州", to: "武威" },
          { from: "武威", to: "张掖" },
          { from: "张掖", to: "嘉峪关" },
        ],
      },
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
      routeSegments: {
        "南京-黄山": [
          { from: "南京", to: "马鞍山" },
          { from: "马鞍山", to: "芜湖" },
          { from: "芜湖", to: "黄山" },
        ],
        "杭州-武夷山": [
          { from: "杭州", to: "金华" },
          { from: "金华", to: "上饶" },
          { from: "上饶", to: "武夷山" },
        ],
        "上海-庐山": [
          { from: "上海", to: "杭州" },
          { from: "杭州", to: "南昌" },
          { from: "南昌", to: "庐山" },
        ],
      },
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
      routeSegments: {
        "拉萨-林芝": [
          { from: "拉萨", to: "山南" },
          { from: "山南", to: "林芝" },
        ],
        "西宁-格尔木": [
          { from: "西宁", to: "德令哈" },
          { from: "德令哈", to: "格尔木" },
        ],
        "昆明-香格里拉": [
          { from: "昆明", to: "楚雄" },
          { from: "楚雄", to: "大理" },
          { from: "大理", to: "丽江" },
          { from: "丽江", to: "香格里拉" },
        ],
      },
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
      routeSegments: {
        "广州-桂林": [
          { from: "广州", to: "肇庆" },
          { from: "肇庆", to: "梧州" },
          { from: "梧州", to: "桂林" },
        ],
        "南宁-张家界": [
          { from: "南宁", to: "柳州" },
          { from: "柳州", to: "桂林" },
          { from: "桂林", to: "怀化" },
          { from: "怀化", to: "张家界" },
        ],
        "长沙-凤凰古城": [
          { from: "长沙", to: "益阳" },
          { from: "益阳", to: "常德" },
          { from: "常德", to: "张家界" },
          { from: "张家界", to: "凤凰古城" },
        ],
      },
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
      segmentPassengers: [
        { from: "成都", to: "西昌", count: 250 },
        { from: "西昌", to: "攀枝花", count: 180 },
        { from: "攀枝花", to: "昆明", count: 120 },
      ],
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
      segmentPassengers: [
        { from: "西安", to: "宝鸡", count: 360 },
        { from: "宝鸡", to: "兰州", count: 300 },
        { from: "兰州", to: "武威", count: 280 },
        { from: "武威", to: "张掖", count: 200 },
        { from: "张掖", to: "嘉峪关", count: 150 },
        { from: "嘉峪关", to: "敦煌", count: 100 },
      ],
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
      segmentPassengers: [
        { from: "广州", to: "肇庆", count: 180 },
        { from: "肇庆", to: "梧州", count: 150 },
        { from: "梧州", to: "桂林", count: 90 },
      ],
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
