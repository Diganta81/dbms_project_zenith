import { Badge, Popover, message } from "antd";
import { useCallback, useEffect, useState } from "react";
import {
  FiBell,
  FiPackage,
  FiRotateCcw,
  FiShoppingBag,
  FiTag,
} from "react-icons/fi";
import { useLocation, useNavigate } from "react-router-dom";
import { apiGet, apiPost } from "../config/api.js";
import { formatDate } from "../config/format.js";
import { loadProducts } from "../config/recommend.js";
import "../styles/notifications.css";

const icons = {
  order: FiPackage,
  refund: FiRotateCcw,
  price: FiTag,
  stock: FiTag,
  cart: FiShoppingBag,
};
const pages = {
  order: "/orderHistory",
  refund: "/orderHistory",
  cart: "/cart",
};

const NotificationBell = () => {
  const [{ unread, items }, setNews] = useState({ unread: 0, items: [] });
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const load = useCallback(async () => {
    try {
      const response = await apiGet("/notifications");
      if (response.status === 200) setNews(await response.json());
    } catch (error) {
      console.error("Error loading notifications:", error);
    }
  }, []);

  // Looks for news on every new page and when the customer comes back to the
  // tab. A timer would keep the free database awake all day.
  useEffect(() => {
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [load, pathname]);

  const handleOpen = async (next) => {
    setOpen(next);
    if (next) return;
    // Closed again: everything in the list has been seen.
    if (unread === 0) return;
    const now = new Date().toISOString();
    setNews({
      unread: 0,
      items: items.map((item) => ({ ...item, read_at: item.read_at || now })),
    });
    try {
      await apiPost("/notifications/read", { up_to: items[0].id });
    } catch (error) {
      console.error("Error saving notifications:", error);
    }
  };

  const openItem = async (item) => {
    handleOpen(false);
    if (pages[item.kind]) {
      navigate(pages[item.kind]);
      return;
    }
    try {
      const [product] = await loadProducts([item]);
      if (product) navigate("/productDetails", { state: { product } });
      else message.info("This product is no longer sold");
    } catch (error) {
      console.error("Error opening the product:", error);
      message.error("Could not open the product");
    }
  };

  const list = items.length ? (
    <ul className="notification-list">
      {items.map((item) => {
        const Icon = icons[item.kind];
        return (
          <li key={item.id}>
            <button
              type="button"
              className={item.read_at ? "" : "is-unread"}
              onClick={() => openItem(item)}
            >
              <Icon />
              <span>
                {item.text}
                <small>{formatDate(item.created_at)}</small>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  ) : (
    <p className="notification-empty muted">
      Order updates appear here, and news about products you follow.
    </p>
  );

  return (
    <Popover
      trigger="click"
      placement="bottomRight"
      overlayClassName="notification-popover"
      title="Notifications"
      open={open}
      onOpenChange={handleOpen}
      content={list}
    >
      <button
        type="button"
        title="Notifications"
        aria-label={unread ? `Notifications, ${unread} new` : "Notifications"}
      >
        <Badge count={unread} size="small" overflowCount={9}>
          <FiBell className="notification-bell" />
        </Badge>
      </button>
    </Popover>
  );
};

export default NotificationBell;
