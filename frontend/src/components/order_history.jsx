import { Input, Modal, message } from "antd";
import { useCallback, useEffect, useState } from "react";
import { apiPost } from "../config/api.js";
import { imageUrl, showNoImage } from "../config/config.js";
import { formatDate, formatPrice } from "../config/format.js";
import EmptyState from "./EmptyState.jsx";
import StatusTag from "./StatusTag.jsx";

const OrderHistory = () => {
  const [orders, setOrders] = useState();
  const [cancelling, setCancelling] = useState(); // the order in the dialog
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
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
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const requestCancel = async () => {
    try {
      const response = await apiPost("/request_cancel", {
        order_id: cancelling.id,
        reason,
      });
      if (response.status === 200) {
        message.success("Request sent");
        setCancelling(undefined);
        load();
      } else {
        message.error(await response.text());
      }
    } catch (error) {
      console.error("Error sending the request:", error);
      message.error("Could not send the request");
    }
  };

  if (!orders) return null;
  if (orders.length === 0) {
    return (
      <EmptyState
        title="No orders yet"
        text="Your orders appear here after you check out."
        link="/deals"
        linkText="See the deals"
      />
    );
  }
  return (
    <div className="order-list">
      {orders.map((order) => (
        <section className="card" key={order.id}>
          <div className="order-head">
            <div>
              <h2>Order #{order.id}</h2>
              <p className="muted">{formatDate(order.time)}</p>
            </div>
            <StatusTag status={order.status} />
          </div>
          <div>
            {order.items.map((item, index) => (
              <div className="item-row" key={index}>
                <img src={imageUrl(item.image)} onError={showNoImage} alt="" />
                <div>
                  <p className="muted">{item.brand_name}</p>
                  <h3>{item.product_name}</h3>
                  <p className="muted">
                    {item.variant_name && `${item.variant_name}, `}
                    quantity {item.quantity}
                  </p>
                </div>
                <span className="item-row-end">
                  {formatPrice(item.unit_price * item.quantity)}
                </span>
              </div>
            ))}
          </div>
          <div className="order-foot">
            <div className="muted">
              {order.courier && (
                <p>
                  Courier: {order.courier}
                  {order.tracking_number && `, ${order.tracking_number}`}
                </p>
              )}
              {Number(order.refunded) > 0 && (
                <p>Refunded: {formatPrice(order.refunded)}</p>
              )}
              {["pending", "confirmed"].includes(order.status) &&
                (order.cancel_requested ? (
                  <p>You asked to cancel this order.</p>
                ) : (
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => {
                      setReason("");
                      setCancelling(order);
                    }}
                  >
                    Ask to cancel
                  </button>
                ))}
            </div>
            <strong>Total {formatPrice(order.total)}</strong>
          </div>
        </section>
      ))}

      <Modal
        title={`Cancel order #${cancelling?.id}?`}
        open={Boolean(cancelling)}
        okText="Send request"
        cancelText="Keep order"
        okButtonProps={{ disabled: !reason.trim() }}
        onOk={requestCancel}
        onCancel={() => setCancelling(undefined)}
      >
        <p className="muted mb-3">
          We check your request. The money goes back to your balance when the
          order is cancelled.
        </p>
        <Input.TextArea
          rows={3}
          maxLength={200}
          aria-label="Reason"
          placeholder="Why do you want to cancel?"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </Modal>
    </div>
  );
};

export default OrderHistory;
