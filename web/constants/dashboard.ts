import {
  LayoutDashboard,
  Wallet,
  Smartphone,
  Wifi,
  Zap,
  Tv,
  GraduationCap,
  ArrowLeftRight,
  Users,
  Settings,
  Headset,
} from "lucide-react";

export const dashboardNavigation = [
  {
    title: "MAIN MENU",
    links: [
      {
        name: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
      },
      {
        name: "My Wallet",
        href: "/dashboard/wallet",
        icon: Wallet,
      },
      {
        name: "Transactions",
        href: "/dashboard/transactions",
        icon: ArrowLeftRight,
      },
    ],
  },
  {
    title: "SERVICES",
    links: [
      {
        name: "Buy Airtime",
        href: "/dashboard/airtime",
        icon: Smartphone,
      },
      {
        name: "Buy Data",
        href: "/dashboard/data",
        icon: Wifi,
      },
      {
        name: "Electricity",
        href: "/dashboard/electricity",
        icon: Zap,
      },
      {
        name: "Cable TV",
        href: "/dashboard/cable-tv",
        icon: Tv,
      },
      {
        name: "Exam PINs",
        href: "/dashboard/exam-pins",
        icon: GraduationCap,
      },
    ],
  },
  {
    title: "ACCOUNT",
    links: [
      {
        name: "Referrals",
        href: "/dashboard/referrals",
        icon: Users,
      },
      {
        name: "Settings",
        href: "/dashboard/settings",
        icon: Settings,
      },
      {
        name: "Help & Support",
        href: "/dashboard/support",
        icon: Headset,
      },
    ],
  },
];