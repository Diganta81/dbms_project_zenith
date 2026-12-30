import { Table, message } from "antd";
import { useEffect, useState } from "react";
import { apiPost } from "../config/api.js";
import { formatDate, formatPrice } from "../config/format.js";
import EmptyState from "./EmptyState.jsx";

const columns = [
  { title: "Date", dataIndex: "time", render: formatDate },
  { title: "Amount", dataIndex: "amount", render: formatPrice },
  { title: "Address", dataIndex: "billing_address" },
  {
    title: "Status",
    dataIndex: "transaction_status",
    render: (status) => <span className="capitalize">{status}</span>,
  },
];

const PaymentHistory = () => {
  const [payments, setPayments] = useState();

  useEffect(() => {
    const load = async () => {
      try {
        const response = await apiPost("/show_payment_history");
        if (response.status === 200) {
          setPayments(await response.json());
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

  if (!payments) return null;
  if (payments.length === 0) {
    return (
      <EmptyState
        title="No payments yet"
        text="Your payments appear here after you place an order."
        link="/deals"
        linkText="See the deals"
      />
    );
  }
  return (
    <section className="card">
      <h2>Payments</h2>
      <div className="table-scroll">
        <Table
          columns={columns}
          dataSource={payments}
          rowKey="payment_id"
          pagination={payments.length > 10 && { pageSize: 10 }}
        />
      </div>
    </section>
  );
};

export default PaymentHistory;
