import { useEffect } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { ShoppingBag, Receipt, BarChart3, Store, TrendingUp } from "lucide-react";
import { useAuthStore } from "../store/authStore";
import { useBusinessStore } from "../store/businessStore";
import { AppetiteMark } from "./AppetiteMark";

// SVG-иконки вместо эмодзи — эмодзи рендерятся по-разному на разных ОС/браузерах
// и не держат единый визуальный вес рядом с остальным интерфейсом.
const BUSINESS_NAV_ITEMS = [
  { to: "/offers", label: "Офферы", icon: ShoppingBag },
  { to: "/orders", label: "Заказы", icon: Receipt },
  { to: "/analytics", label: "Аналитика", icon: BarChart3 },
];

const ADMIN_NAV_ITEMS = [
  { to: "/platform/businesses", label: "Заведения", icon: Store },
  { to: "/platform/stats", label: "GMV", icon: TrendingUp },
];

export function Layout() {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const business = useBusinessStore((state) => state.business);
  const fetchBusiness = useBusinessStore((state) => state.fetch);
  const isAdmin = user?.role === "ADMIN";

  useEffect(() => {
    // /businesses/mine отдаёт 403 для ADMIN (RolesGuard требует именно BUSINESS) — не зовём зря.
    if (!isAdmin) void fetchBusiness();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const navItems = isAdmin ? ADMIN_NAV_ITEMS : BUSINESS_NAV_ITEMS;

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="admin-wordmark">
            <AppetiteMark size={24} />
            Appetite
          </div>
          <p className="admin-role">{isAdmin ? "Панель платформы" : "Панель бизнеса"}</p>
        </div>
        <nav className="admin-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `admin-nav-link${isActive ? " is-active" : ""}`}
            >
              <item.icon size={18} strokeWidth={2} aria-hidden="true" />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="admin-sidebar-footer">
          <p className="admin-sidebar-name">{isAdmin ? user?.name : (business?.name ?? user?.name)}</p>
          <p className="admin-sidebar-email">{user?.email}</p>
          <button className="btn btn-secondary btn-sm admin-logout" onClick={() => void logout()}>
            Выйти
          </button>
        </div>
      </aside>
      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}
