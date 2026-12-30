import { Checkbox, message } from "antd";
import { useEffect, useState } from "react";
import { apiPost } from "../config/api.js";
import { imageUrl, showNoImage } from "../config/config.js";
import { formatDate, formatPrice } from "../config/format.js";
import EmptyState from "./EmptyState.jsx";

// Orders of a shop that still have to be confirmed.
const ShopOrders = () => {
  const [orders, setOrders] = useState();
  const [selected, setSelected] = useState([]);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await apiPost("/show_orders");
        if (response.status === 200) {
          setOrders(await response.json());
        } else {
          message.error(await response.text());
        }
      } catch (error) {
        console.error("Error loading orders:", error);
        message.error("Could not load the orders");
      }
    };
    load();
  }, []);

  const toggle = (order) =>
    setSelected(
      selected.includes(order)
        ? selected.filter((item) => item !== order)
        : [...selected, order],
    );

  const handleConfirmOrder = async () => {
    try {
      const response = await apiPost("/shop_confirmation", {
        products: selected,
      });
      if (response.status === 200) {
        message.success("Order confirmed successfully");
        setOrders(orders.filter((order) => !selected.includes(order)));
        setSelected([]);
      } else {
        message.error(await response.text());
      }
    } catch (error) {
      console.error("Error confirming order", error);
      message.error("Error confirming order");
    }
  };

  if (!orders) return null;
  if (orders.length === 0) {
    return (
      <EmptyState
        title="No orders waiting"
        text="New orders appear here for you to confirm."
      />
    );
  }
  return (
    <section className="card">
      <div className="orders-head">
        <h2>Orders to confirm</h2>
        <button
          type="button"
          className="btn"
          disabled={selected.length === 0}
          onClick={handleConfirmOrder}
        >
          {selected.length ? `Confirm ${selected.length} selected` : "Confirm"}
        </button>
      </div>
      <div>
        {orders.map((order) => (
          <label className="item-row shop-order" key={order.id}>
            <Checkbox
              checked={selected.includes(order)}
              onChange={() => toggle(order)}
            />
            <img src={imageUrl(order.image)} onError={showNoImage} alt="" />
            <div>
              <p className="muted">{order.brand_name}</p>
              <h3>{order.product_name}</h3>
              <p className="muted">
                {order.variant_name && `${order.variant_name}, `}
                quantity {order.quantity}, ordered {formatDate(order.time)}
              </p>
            </div>
            <span className="item-row-end">
              {formatPrice(order.unit_price * order.quantity)}
            </span>
          </label>
        ))}
      </div>
    </section>
  );
};

export default ShopOrders;
