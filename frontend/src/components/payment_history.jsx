import { Table, message } from "antd";
import React, { useEffect } from "react";
import { useData } from "./Datacontext.jsx";
import { apiPost } from "../config/api.js";

const PaymentPage = () => {
  const { paymentHistory, setPaymentHistory } = useData();

  useEffect(() => {
    const load = async () => {
      try {
        const response = await apiPost("/show_payment_history");
        if (response.status === 200) {
          setPaymentHistory(await response.json());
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
  const columns = [
    {
      title: "Payment ID",
      dataIndex: "payment_id",
      key: "payment_id",
    },
    {
      title: "Date",
      dataIndex: "time",
      key: "time",
      render: (time) => new Date(time).toLocaleString(),
    },
    {
      title: "Amount",
      dataIndex: "amount",
      key: "amount",
    },
    {
      title: "Billing Address",
      dataIndex: "billing_address",
      key: "billing_address",
    },
    {
      title: "Transaction Status",
      dataIndex: "transaction_status",
      key: "transaction_status",
    },
    {
      title: "Customer Phone",
      dataIndex: "c_phone",
      key: "c_phone",
    },
  ];

  return (
    <div>
      <Table
        columns={columns}
        dataSource={paymentHistory}
        rowKey="payment_id"
      />
    </div>
  );
};

export default PaymentPage;
