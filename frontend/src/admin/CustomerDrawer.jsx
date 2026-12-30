import { Drawer, Input, Modal, Table } from "antd";
import { useState } from "react";
import { Link } from "react-router-dom";
import { formatDate, formatPrice } from "../config/format.js";
import StatusTag from "../components/StatusTag.jsx";
import { save, useLoad } from "./api.js";
import SegmentTag from "./SegmentTag.jsx";

const CustomerDrawer = ({ phone, onClose, onChange }) => {
  const { data, reload } = useLoad(phone ? `/customers/${phone}` : null);
  const [suspending, setSuspending] = useState(false);
  const [reason, setReason] = useState("");
  const customer = data?.phone_number === phone ? data : null;

  const send = async (action, body, success) => {
    if (await save("POST", `/customers/${phone}/${action}`, body, success)) {
      setSuspending(false);
      setReason("");
      reload();
      onChange();
    }
  };

  const facts = customer && [
    ["Phone number", customer.phone_number],
    ["E-mail", customer.e_mail || "–"],
    ["Balance", formatPrice(customer.balance)],
    [
      "Birthday",
      customer.birtday
        ? new Date(customer.birtday).toLocaleDateString("en-GB", {
            dateStyle: "medium",
          })
        : "–",
    ],
    ["Orders", customer.orders],
    ["Spent", formatPrice(customer.spent)],
    [
      "Member since",
      customer.created_at ? formatDate(customer.created_at) : "Not recorded",
    ],
  ];

  return (
    <Drawer
      title={customer?.name || "Customer"}
      width={620}
      open={Boolean(phone)}
      onClose={onClose}
      extra={customer && <SegmentTag segment={customer.segment} />}
    >
      {customer && (
        <>
          {customer.suspended_at && (
            <div className="notice">
              <strong>
                Suspended since {formatDate(customer.suspended_at)}
              </strong>
              <p>{customer.suspended_reason}</p>
            </div>
          )}
          <dl className="detail-facts">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <div className="pb-5">
            {customer.suspended_at ? (
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => send("restore", {}, "Account restored")}
              >
                Restore account
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setSuspending(true)}
              >
                Suspend account
              </button>
            )}
          </div>
          <section className="detail-section">
            <h3>Purchase history</h3>
            <Table
              size="small"
              rowKey="id"
              dataSource={customer.purchases}
              locale={{ emptyText: "No orders yet" }}
              pagination={{ pageSize: 10, hideOnSinglePage: true }}
              columns={[
                {
                  title: "Order",
                  dataIndex: "id",
                  render: (id, { time }) => (
                    <>
                      <Link
                        className="text-link"
                        to={`/admin/orders?search=${id}`}
                      >
                        #{id}
                      </Link>
                      <p className="muted">{formatDate(time)}</p>
                    </>
                  ),
                },
                {
                  title: "Items",
                  dataIndex: "items",
                  render: (items) => (
                    <span className="whitespace-pre-line">{items}</span>
                  ),
                },
                {
                  title: "Total",
                  dataIndex: "total",
                  render: (total, { status }) => (
                    <>
                      <p>{formatPrice(total)}</p>
                      <StatusTag status={status} />
                    </>
                  ),
                },
              ]}
            />
          </section>
        </>
      )}
      <Modal
        title={`Suspend ${customer?.name}?`}
        open={suspending}
        okText="Suspend"
        okButtonProps={{ disabled: !reason.trim() }}
        onOk={() => send("suspend", { reason }, "Account suspended")}
        onCancel={() => setSuspending(false)}
      >
        <p className="muted mb-3">
          The customer is logged out and cannot log in or order until you
          restore the account.
        </p>
        <Input.TextArea
          rows={2}
          maxLength={200}
          aria-label="Reason"
          placeholder="Reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </Modal>
    </Drawer>
  );
};

export default CustomerDrawer;
