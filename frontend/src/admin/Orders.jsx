import { Select, Table, Tag } from "antd";
import { useState } from "react";
import { formatDate, formatPrice } from "../config/format.js";
import StatusTag from "../components/StatusTag.jsx";
import { paging, useFilters, useLoad } from "./api.js";
import Couriers from "./Couriers.jsx";
import OrderDrawer from "./OrderDrawer.jsx";
import SearchBox from "./SearchBox.jsx";

const statuses = [
  { value: "", label: "All orders" },
  { value: "cancel_requested", label: "Requests to cancel" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
  { value: "returned", label: "Returned" },
];

const Orders = () => {
  const filters = useFilters();
  const { values, change, query } = filters;
  const { data, loading, reload } = useLoad(`/orders?${query}`);
  const [openOrder, setOpenOrder] = useState();
  const [showCouriers, setShowCouriers] = useState(false);

  const columns = [
    {
      title: "Order",
      dataIndex: "id",
      render: (id) => (
        <button
          type="button"
          className="text-link"
          onClick={() => setOpenOrder(id)}
        >
          #{id}
        </button>
      ),
    },
    { title: "Date", dataIndex: "time", className: "date", render: formatDate },
    {
      title: "Customer",
      dataIndex: "customer_name",
      render: (name, row) => (
        <>
          <p>{name}</p>
          <p className="muted">{row.customer_phone}</p>
        </>
      ),
    },
    { title: "Items", dataIndex: "items" },
    {
      title: "Total",
      dataIndex: "total",
      className: "number",
      render: formatPrice,
    },
    {
      title: "Payment",
      dataIndex: "payment",
      render: (payment) => (
        <span className="capitalize">{payment || "Not recorded"}</span>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      render: (status, row) => (
        <>
          <StatusTag status={status} />
          {row.cancel_requested &&
            ["pending", "confirmed"].includes(status) && (
              <Tag color="red">Wants to cancel</Tag>
            )}
        </>
      ),
    },
    {
      title: "Courier",
      dataIndex: "courier",
      render: (courier) => courier || "–",
    },
  ];

  return (
    <>
      <div className="page-title">
        <h1>Orders</h1>
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => setShowCouriers(true)}
        >
          Manage couriers
        </button>
      </div>
      <div className="admin-filters">
        <SearchBox
          placeholder="Order number, customer or phone"
          value={values.search}
          onSearch={(search) => change({ search })}
        />
        <Select
          aria-label="Status"
          value={values.status || ""}
          options={statuses}
          onChange={(status) => change({ status })}
        />
      </div>
      <div className="admin-table">
        <Table
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={data?.rows}
          pagination={paging(data, filters)}
        />
      </div>
      <OrderDrawer
        id={openOrder}
        onClose={() => setOpenOrder(undefined)}
        onChange={reload}
      />
      <Couriers open={showCouriers} onClose={() => setShowCouriers(false)} />
    </>
  );
};

export default Orders;
