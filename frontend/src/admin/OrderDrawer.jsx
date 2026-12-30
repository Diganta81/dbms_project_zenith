import {
  Checkbox,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
} from "antd";
import { useEffect, useState } from "react";
import { imageUrl, showNoImage } from "../config/config.js";
import { formatDate, formatPrice } from "../config/format.js";
import StatusTag from "../components/StatusTag.jsx";
import { save, useLoad } from "./api.js";

const nextStep = {
  pending: ["confirmed", "Confirm order"],
  confirmed: ["shipped", "Mark as shipped"],
  shipped: ["delivered", "Mark as delivered"],
};

const OrderDrawer = ({ id, onClose, onChange }) => {
  const { data, reload } = useLoad(id ? `/orders/${id}` : null);
  const { data: couriers } = useLoad(id ? "/couriers" : null);
  const [dialog, setDialog] = useState(); // "cancel" or "refund"
  const [courierForm] = Form.useForm();
  const [form] = Form.useForm();
  const order = data?.id === id ? data : null; // not the order shown before

  useEffect(() => {
    if (order) {
      courierForm.setFieldsValue({
        courier_id: order.courier_id ?? undefined,
        tracking_number: order.tracking_number,
      });
    }
  }, [order, courierForm]);

  const send = async (action, body, success) => {
    const result = await save("POST", `/orders/${id}/${action}`, body, success);
    if (result) {
      setDialog(undefined);
      reload();
      onChange();
    }
  };

  const openDialog = (name) => {
    form.resetFields();
    if (name === "cancel") {
      form.setFieldsValue({ reason: order.cancel_requested || "" });
    } else {
      form.setFieldsValue({
        amount: Number(order.total) - Number(order.refunded),
        returned: order.status === "delivered",
      });
    }
    setDialog(name);
  };

  const open = ["pending", "confirmed"].includes(order?.status);
  const left = order?.payment
    ? Number(order.total) - Number(order.refunded)
    : 0;
  const canRefund =
    left > 0 && ["shipped", "delivered", "returned"].includes(order.status);
  const step = nextStep[order?.status];

  return (
    <Drawer
      title={`Order #${id ?? ""}`}
      width={620}
      open={Boolean(id)}
      onClose={onClose}
      extra={order && <StatusTag status={order.status} />}
    >
      {order && (
        <>
          {open && order.cancel_requested && (
            <div className="notice">
              <strong>The customer wants to cancel</strong>
              <p>{order.cancel_requested}</p>
              <div className="admin-actions">
                <button
                  type="button"
                  className="btn btn-small"
                  onClick={() => openDialog("cancel")}
                >
                  Cancel and refund
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-small"
                  onClick={() => send("keep", {}, "Request declined")}
                >
                  Keep the order
                </button>
              </div>
            </div>
          )}

          <dl className="detail-facts">
            <div>
              <dt>Customer</dt>
              <dd>
                {order.customer_name}
                <br />
                {order.customer_phone}
                <br />
                {order.e_mail}
              </dd>
            </div>
            <div>
              <dt>Delivery address</dt>
              <dd>{order.address || "Not recorded"}</dd>
            </div>
            <div>
              <dt>Ordered</dt>
              <dd>{formatDate(order.time)}</dd>
            </div>
            <div>
              <dt>Payment</dt>
              <dd>
                {order.payment ? (
                  <>
                    #{order.payment.payment_id},{" "}
                    {formatPrice(order.payment.amount)} from the Zenith balance
                    <br />
                    <span className="capitalize">
                      {order.payment.transaction_status}
                    </span>
                    , {formatDate(order.payment.time)}
                  </>
                ) : (
                  "Not recorded"
                )}
              </dd>
            </div>
          </dl>

          <div className="admin-actions pb-5">
            {step && (
              <button
                type="button"
                className="btn"
                onClick={() =>
                  send("status", { status: step[0] }, `Order ${step[0]}`)
                }
              >
                {step[1]}
              </button>
            )}
            {open && (
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => openDialog("cancel")}
              >
                Cancel order
              </button>
            )}
            {canRefund && (
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => openDialog("refund")}
              >
                Refund
              </button>
            )}
          </div>

          <section className="detail-section">
            <h3>Items</h3>
            {order.items.map((item) => (
              <div className="item-row" key={item.id}>
                <img src={imageUrl(item.image)} onError={showNoImage} alt="" />
                <div>
                  <p>{item.product_name}</p>
                  <p className="muted">
                    {item.variant_name && `${item.variant_name}, `}
                    {item.quantity} × {formatPrice(item.unit_price)}
                  </p>
                  <p className="muted">
                    {item.shop_name}
                    {order.status === "pending" &&
                      (item.shop_confirmed
                        ? ", confirmed by the shop"
                        : ", waiting for the shop")}
                  </p>
                </div>
                <span className="item-row-end">
                  {formatPrice(item.unit_price * item.quantity)}
                </span>
              </div>
            ))}
            <p className="card-head mt-4 mb-0">
              <strong>Total</strong>
              <strong>{formatPrice(order.total)}</strong>
            </p>
          </section>

          <section className="detail-section">
            <h3>Courier</h3>
            {open || order.status === "shipped" ? (
              <Form
                form={courierForm}
                layout="vertical"
                requiredMark={false}
                onFinish={(values) =>
                  send("courier", values, "Courier assigned")
                }
              >
                <div className="form-grid">
                  <Form.Item
                    name="courier_id"
                    label="Courier"
                    rules={[{ required: true, message: "Choose a courier" }]}
                  >
                    <Select
                      notFoundContent="Add one under Manage couriers"
                      options={couriers
                        ?.filter(
                          ({ id: courier, active }) =>
                            active || courier === order.courier_id,
                        )
                        .map(({ id: value, name }) => ({ value, label: name }))}
                    />
                  </Form.Item>
                  <Form.Item name="tracking_number" label="Tracking number">
                    <Input maxLength={100} />
                  </Form.Item>
                </div>
                <button type="submit" className="btn btn-outline btn-small">
                  Save courier
                </button>
              </Form>
            ) : (
              <p>
                {order.courier || "None"}
                {order.tracking_number && `, ${order.tracking_number}`}
              </p>
            )}
          </section>

          {order.refunds.length > 0 && (
            <section className="detail-section">
              <h3>Refunds</h3>
              {order.refunds.map((refund) => (
                <p key={refund.id}>
                  {formatPrice(refund.amount)}, {refund.reason}{" "}
                  <span className="muted">
                    ({refund.refunded_by}, {formatDate(refund.time)})
                  </span>
                </p>
              ))}
            </section>
          )}

          <section className="detail-section">
            <h3>History</h3>
            {order.log.map((entry) => (
              <p key={entry.id} className="mb-2">
                <StatusTag status={entry.status} />
                {formatDate(entry.time)}
                <span className="muted">
                  {entry.changed_by && ` by ${entry.changed_by}`}
                  {entry.note && `, ${entry.note}`}
                </span>
              </p>
            ))}
          </section>
        </>
      )}

      <Modal
        title={
          dialog === "cancel" ? `Cancel order #${id}` : `Refund order #${id}`
        }
        open={Boolean(dialog)}
        okText={dialog === "cancel" ? "Cancel order" : "Refund"}
        cancelText="Back"
        onOk={form.submit}
        onCancel={() => setDialog(undefined)}
      >
        <p className="muted mb-4">
          {dialog === "refund" &&
            "The money goes to the Zenith balance of the customer."}
          {dialog === "cancel" &&
            (order?.payment
              ? `${formatPrice(order.total)} goes back to the customer and the items go back in stock.`
              : "The items go back in stock. No payment is recorded, so nothing is refunded.")}
        </p>
        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          onFinish={(values) =>
            send(
              dialog,
              values,
              dialog === "cancel" ? "Order cancelled" : "Refunded",
            )
          }
        >
          {dialog === "refund" && (
            <Form.Item
              name="amount"
              label={`Amount (at most ${formatPrice(left)})`}
              rules={[{ required: true, message: "Enter the amount" }]}
            >
              <InputNumber min={1} max={left} precision={0} />
            </Form.Item>
          )}
          <Form.Item
            name="reason"
            label="Reason"
            rules={[
              { required: true, whitespace: true, message: "Enter a reason" },
            ]}
          >
            <Input.TextArea rows={2} maxLength={200} />
          </Form.Item>
          {dialog === "refund" && order?.status !== "returned" && (
            <Form.Item name="returned" valuePropName="checked">
              <Checkbox>The items came back, put them in stock again</Checkbox>
            </Form.Item>
          )}
        </Form>
      </Modal>
    </Drawer>
  );
};

export default OrderDrawer;
