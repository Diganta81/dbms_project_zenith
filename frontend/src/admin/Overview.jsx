import { Segmented, Table } from "antd";
import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { formatPrice } from "../config/format.js";
import StatusTag from "../components/StatusTag.jsx";
import { useFilters, useLoad } from "./api.js";
import BarChart from "./BarChart.jsx";
import ProductCell from "./ProductCell.jsx";

const periods = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "365", label: "1 year" },
  { value: "all", label: "All time" },
];

// "2026-12-30" as a local date
const readDate = (text) => new Date(`${text}T00:00:00`);
const formatDay = (text) =>
  readDate(text).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
const formatMonth = (text) =>
  readDate(text).toLocaleDateString("en-GB", {
    month: "short",
    year: "numeric",
  });

const percent = (part, whole) =>
  whole ? `${Math.round((part / whole) * 100)}%` : "–";

const count = (number, one, many) => `${number} ${number === 1 ? one : many}`;

const compare = (now, before) => {
  if (!before) return null;
  const change = Math.round(((now - before) / before) * 100);
  return `${change > 0 ? "+" : ""}${change}% vs the period before`;
};

const Overview = () => {
  const { alerts } = useOutletContext();
  const { values, change } = useFilters();
  const days = values.days || "30";
  const { data } = useLoad(`/overview?days=${encodeURIComponent(days)}`);
  const [metric, setMetric] = useState("revenue");
  const [view, setView] = useState("chart");

  if (!data) return null;
  const { totals, previous, retention } = data;
  const formatLabel = data.unit === "month" ? formatMonth : formatDay;
  const formatValue =
    metric === "revenue" ? formatPrice : (value) => `${value} orders`;

  const stats = [
    [
      "Revenue",
      formatPrice(totals.revenue),
      compare(totals.revenue, previous?.revenue),
    ],
    ["Orders", totals.orders, compare(totals.orders, previous?.orders)],
    [
      "Average order",
      formatPrice(totals.average_order),
      compare(totals.average_order, previous?.average_order),
    ],
    [
      "Customers who come back",
      percent(retention.returning, retention.buyers),
      `${retention.returning} of ${retention.buyers} ever ordered twice or more`,
    ],
  ];

  return (
    <>
      <div className="page-title">
        <h1>Overview</h1>
        <Segmented
          options={periods}
          value={days}
          onChange={(value) => change({ days: value })}
        />
      </div>

      {alerts &&
        (alerts.pending_orders > 0 ||
          alerts.cancel_requests > 0 ||
          alerts.low_stock > 0) && (
          <div className="notice admin-actions">
            {alerts.pending_orders > 0 && (
              <Link className="text-link" to="/admin/orders?status=pending">
                {count(
                  alerts.pending_orders,
                  "order waiting",
                  "orders waiting",
                )}
              </Link>
            )}
            {alerts.cancel_requests > 0 && (
              <Link
                className="text-link"
                to="/admin/orders?status=cancel_requested"
              >
                {count(
                  alerts.cancel_requests,
                  "request to cancel",
                  "requests to cancel",
                )}
              </Link>
            )}
            {alerts.low_stock > 0 && (
              <Link className="text-link" to="/admin/inventory?stock=low">
                {count(
                  alerts.low_stock,
                  "product low in stock",
                  "products low in stock",
                )}
              </Link>
            )}
          </div>
        )}

      <dl className="stat-row">
        {stats.map(([label, value, note]) => (
          <div className="stat" key={label}>
            <dt className="muted">{label}</dt>
            <dd>{value}</dd>
            {note && <small>{note}</small>}
          </div>
        ))}
      </dl>

      <div className="overview-grid">
        <section className="card wide">
          <div className="card-head">
            <h2>
              {data.unit === "month" ? "Sales per month" : "Sales per day"}
            </h2>
            <div className="admin-actions">
              <Segmented
                value={metric}
                onChange={setMetric}
                options={[
                  { value: "revenue", label: "Revenue" },
                  { value: "orders", label: "Orders" },
                ]}
              />
              <Segmented
                value={view}
                onChange={setView}
                options={[
                  { value: "chart", label: "Chart" },
                  { value: "table", label: "Table" },
                ]}
              />
            </div>
          </div>
          {view === "chart" ? (
            <BarChart
              format={formatValue}
              points={data.sales.map((row) => ({
                label: formatLabel(row.date),
                value: row[metric],
              }))}
            />
          ) : (
            <Table
              size="small"
              rowKey="date"
              dataSource={[...data.sales].reverse()}
              pagination={{ pageSize: 10, hideOnSinglePage: true }}
              columns={[
                {
                  title: data.unit === "month" ? "Month" : "Day",
                  dataIndex: "date",
                  render: formatLabel,
                },
                { title: "Revenue", dataIndex: "revenue", render: formatPrice },
                { title: "Orders", dataIndex: "orders" },
              ]}
            />
          )}
        </section>

        <section className="card">
          <h2>Best-selling products</h2>
          {data.products.length === 0 && (
            <p className="muted">Nothing was sold in this period.</p>
          )}
          <ol className="rank-list">
            {data.products.map((product) => (
              <li key={product.product_id}>
                <ProductCell
                  image={product.image}
                  name={product.product_name}
                />
                <div className="number">
                  <p>{product.sold} sold</p>
                  <p className="muted">{formatPrice(product.sales)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <div className="editor-side content-start">
          <section className="card">
            <h2>Orders by status</h2>
            {data.statuses.length === 0 && (
              <p className="muted">No orders in this period.</p>
            )}
            <ul className="rank-list">
              {data.statuses.map(({ status, orders }) => (
                <li key={status}>
                  <Link to={`/admin/orders?status=${status}`}>
                    <StatusTag status={status} />
                  </Link>
                  <span className="number">{orders}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="card">
            <h2>Customer retention</h2>
            <p className="muted mb-3">
              Customers of each month who had ordered in an earlier month.
            </p>
            <Table
              size="small"
              rowKey="month"
              pagination={false}
              dataSource={retention.months}
              columns={[
                { title: "Month", dataIndex: "month", render: formatMonth },
                { title: "Customers", dataIndex: "customers" },
                {
                  title: "Came back",
                  dataIndex: "returning",
                  render: (value, row) =>
                    row.customers
                      ? `${value} (${percent(value, row.customers)})`
                      : "–",
                },
              ]}
            />
          </section>
        </div>
      </div>
    </>
  );
};

export default Overview;
