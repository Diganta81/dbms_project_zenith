import { Badge } from "antd";
import { useEffect } from "react";
import {
  FiBarChart2,
  FiBox,
  FiExternalLink,
  FiGrid,
  FiLogOut,
  FiShoppingBag,
  FiTag,
  FiUsers,
} from "react-icons/fi";
import { Link, Navigate, NavLink, Outlet, useLocation } from "react-router-dom";
import { useData } from "../components/Datacontext.jsx";
import { useLoad } from "./api.js";
import "./admin.css";

const AdminLayout = () => {
  const { adminName, endSession } = useData();
  const { pathname } = useLocation();
  const { data: alerts, reload } = useLoad(adminName ? "/alerts" : null);

  // Keep the numbers right after a change and while the page stays open.
  useEffect(() => {
    if (!adminName) return undefined;
    window.addEventListener("admin-changed", reload);
    const timer = setInterval(reload, 60000);
    return () => {
      window.removeEventListener("admin-changed", reload);
      clearInterval(timer);
    };
  }, [adminName, reload]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  if (!adminName) return <Navigate to="/admin/login" replace />;

  const links = [
    { to: "/admin", icon: <FiBarChart2 />, text: "Overview" },
    {
      to: "/admin/orders",
      icon: <FiShoppingBag />,
      text: "Orders",
      count: alerts?.pending_orders,
      title: "Orders waiting",
    },
    { to: "/admin/products", icon: <FiGrid />, text: "Products" },
    { to: "/admin/catalog", icon: <FiTag />, text: "Categories" },
    {
      to: "/admin/inventory",
      icon: <FiBox />,
      text: "Inventory",
      count: alerts?.low_stock,
      title: "Products low in stock",
    },
    { to: "/admin/customers", icon: <FiUsers />, text: "Customers" },
  ];

  return (
    <div className="admin">
      <aside className="admin-side">
        <Link to="/admin" className="admin-logo">
          <img src="/project_logo.png" alt="Zenith" />
          <span>Admin</span>
        </Link>
        <nav aria-label="Dashboard">
          {links.map(({ to, icon, text, count, title }) => (
            <NavLink key={to} to={to} end={to === "/admin"}>
              {icon}
              <span>{text}</span>
              {count > 0 && (
                <Badge count={count} title={`${title}: ${count}`} />
              )}
            </NavLink>
          ))}
        </nav>
        <div className="admin-side-end">
          <Link to="/">
            <FiExternalLink /> <span>View shop</span>
          </Link>
          <button type="button" onClick={endSession}>
            <FiLogOut /> <span>Log out {adminName}</span>
          </button>
        </div>
      </aside>
      <main className="admin-main">
        <Outlet context={{ alerts }} />
      </main>
    </div>
  );
};

export default AdminLayout;
