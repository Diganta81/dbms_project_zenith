import { message } from "antd";
import { useEffect, useState } from "react";
import { apiPost } from "../config/api.js";
import { imageUrl, showNoImage } from "../config/config.js";
import { formatDate, formatPrice } from "../config/format.js";
import EmptyState from "./EmptyState.jsx";

const OrderHistory = () => {
  const [orders, setOrders] = useState();

  useEffect(() => {
    const load = async () => {
      try {
        const response = await apiPost("/show_order_history");
        if (response.status === 200) {
          setOrders(await response.json());
        } else {
          message.error(await response.text());
        }
      } catch (error) {
        console.error("Error loading history:", error);
        message.error("Could not load the history");
      }
    };
    load();
  }, []);

  if (!orders) return null;
  if (orders.length === 0) {
    return (
      <EmptyState
        title="No confirmed orders yet"
        text="An order appears here once the shop has confirmed it."
        link="/deals"
        linkText="See the deals"
      />
    );
  }
  return (
    <section className="card">
      <h2>Orders</h2>
      <div>
        {orders.map((order) => (
          <div
            className="item-row"
            key={`${order.product_id}-${order.license}-${order.time}`}
          >
            <img src={imageUrl(order.image)} onError={showNoImage} alt="" />
            <div>
              <p className="muted">{order.brand_name}</p>
              <h3>{order.product_name}</h3>
              <p className="muted">
                Quantity {order.quantity}, ordered {formatDate(order.time)}
              </p>
            </div>
            <span className="item-row-end muted">
              List price {formatPrice(order.price)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
};

export default OrderHistory;
