const RESIDENT_GROUPS = [
  {
    id: "my-home",
    label: "Căn hộ của tôi",
    icon: "building",
    items: [
      {
        to: "/",
        label: "Căn hộ của tôi",
        desc: "Vị trí căn hộ trên toà nhà & thành viên trong hộ",
        icon: "building",
        domainClass: "dom-apt",
        end: true,
      },
    ],
  },
  {
    id: "my-bills",
    label: "Hoá đơn & Quỹ",
    icon: "invoice",
    items: [
      {
        to: "/my-bills",
        label: "Hoá đơn & Quỹ",
        desc: "Hoá đơn phí, biên lai & đợt đóng góp tự nguyện",
        icon: "invoice",
        domainClass: "dom-bill",
      },
    ],
  },
  {
    id: "my-account",
    label: "Tài khoản",
    icon: "key",
    items: [
      {
        to: "/profile",
        label: "Tài khoản",
        desc: "Đổi mật khẩu bảo vệ tài khoản cư dân",
        icon: "lock",
        domainClass: "dom-sec",
      },
    ],
  },
];

function getStaffGroups(role) {
  const systemItems = [];
  if (role === "ADMIN") {
    systemItems.push(
      {
        to: "/accounts",
        label: "Phân quyền BQT",
        desc: "Thẻ định danh & cấp tài khoản nhân sự",
        icon: "idCard",
        domainClass: "dom-sec",
      },
      {
        to: "/audit-logs",
        label: "Nhật ký kiểm toán",
        desc: "Dòng thời gian thay đổi trước → sau",
        icon: "shield",
        domainClass: "dom-sec",
      },
    );
  }
  systemItems.push({
    to: "/profile",
    label: "Hồ sơ cá nhân",
    desc: "Thông tin liên hệ & đổi mật khẩu",
    icon: "user",
    domainClass: "dom-sec",
  });

  return [
    {
      id: "overview",
      label: "Tổng quan",
      icon: "grid",
      items: [
        {
          to: "/",
          label: "Tổng quan",
          desc: "Toà nhà, cư dân & tiến độ thu trong một màn hình",
          icon: "grid",
          domainClass: "dom-apt",
          end: true,
        },
      ],
    },
    {
      id: "building",
      label: "Toà nhà & Cư dân",
      icon: "building",
      items: [
        {
          to: "/apartments",
          label: "Căn hộ",
          desc: "Mặt cắt toà nhà & sơ đồ mặt bằng tầng",
          icon: "building",
          domainClass: "dom-apt",
        },
        {
          to: "/residents",
          label: "Hộ và nhân khẩu",
          desc: "Biển số căn, thành viên hộ & biến động cư trú",
          icon: "users",
          domainClass: "dom-res",
        },
        ...(["ADMIN", "BQT"].includes(role)
          ? [
              {
                to: "/resident-accounts",
                label: "Tài khoản cư dân",
                desc: "Duyệt đăng ký & cấp thẻ truy cập cho hộ",
                icon: "key",
                domainClass: "dom-res",
              },
            ]
          : []),
      ],
    },
    {
      id: "finance",
      label: "Tài chính & Quỹ",
      icon: "wallet",
      items: [
        {
          to: "/billing",
          label: "Bảng thu & Biên lai",
          desc: "Bản đồ thu phí toà nhà & giấy báo",
          icon: "invoice",
          domainClass: "dom-bill",
        },
        {
          to: "/payments",
          label: "Thu phí & Ủng hộ",
          desc: "Quầy thu phí bắt buộc & quỹ tự nguyện",
          icon: "creditCard",
          domainClass: "dom-pay",
        },
        {
          to: "/fees-campaigns",
          label: "Đơn giá & Quỹ",
          desc: "Đồng hồ đơn giá/m² & đợt vận động",
          icon: "coins",
          domainClass: "dom-fund",
        },
        {
          to: "/reports",
          label: "Báo cáo & Lịch sử",
          desc: "Cơ cấu thu & tra cứu chứng từ",
          icon: "pieChart",
          domainClass: "dom-rep",
        },
      ],
    },
    {
      id: "system",
      label: "Hệ thống",
      icon: "settings",
      items: systemItems,
    },
  ];
}

export function getNavGroups(role) {
  return role === "RESIDENT" ? RESIDENT_GROUPS : getStaffGroups(role);
}

export function isItemActive(item, pathname) {
  return item.end ? pathname === item.to : pathname.startsWith(item.to);
}

export function findActiveNav(groups, pathname) {
  for (const group of groups) {
    const item = group.items.find((entry) => isItemActive(entry, pathname));
    if (item) return { group, item };
  }
  return { group: null, item: null };
}
