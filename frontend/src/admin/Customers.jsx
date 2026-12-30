import { Select, Table, Tag } from "antd";
import { useState } from "react";
import { formatDate, formatPrice } from "../config/format.js";
import { paging, useFilters, useLoad } from "./api.js";
import CustomerDrawer from "./CustomerDrawer.jsx";
import SearchBox from "./SearchBox.jsx";
import SegmentTag from "./SegmentTag.jsx";
import { segments } from "./segments.js";

const Customers = () => {
  const filters = useFilters();
  const { values, change, query } = filters;
  const { data, loading, reload } = useLoad(`/customers?${query}`);
  const [openPhone, setOpenPhone] = useState();

  const count = (segment) =>
    data?.segments.find((row) => row.segment === segment)?.customers || 0;

  return (
    <>
      <div className="page-title">
        <h1>Customers</h1>
      </div>
      <div className="admin-filters">
        <SearchBox
          placeholder="Name, phone or e-mail"
          value={values.search}
          onSearch={(search) => change({ search })}
        />
        <Select
          aria-label="Segment"
          popupMatchSelectWidth={false}
          value={values.segment || ""}
          onChange={(segment) => change({ segment })}
          options={[
            { value: "", label: "All customers" },
            ...Object.entries(segments).map(([value, { label, help }]) => ({
              value,
              label: `${label} (${count(value)})`,
              title: help,
            })),
            { value: "suspended", label: "Suspended" },
          ]}
        />
      </div>
      {segments[values.segment] && (
        <p className="muted mb-4">{segments[values.segment].help}</p>
      )}
      <div className="admin-table">
        <Table
          rowKey="phone_number"
          loading={loading}
          dataSource={data?.rows}
          pagination={paging(data, filters)}
          columns={[
            {
              title: "Customer",
              dataIndex: "name",
              render: (name, row) => (
                <>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => setOpenPhone(row.phone_number)}
                  >
                    {name}
                  </button>
                  <p className="muted">{row.phone_number}</p>
                </>
              ),
            },
            {
              title: "E-mail",
              dataIndex: "e_mail",
              render: (mail) => mail || "–",
            },
            {
              title: "Segment",
              dataIndex: "segment",
              render: (segment, row) => (
                <>
                  <SegmentTag segment={segment} />
                  {row.suspended_at && <Tag color="red">Suspended</Tag>}
                </>
              ),
            },
            { title: "Orders", dataIndex: "orders", className: "number" },
            {
              title: "Spent",
              dataIndex: "spent",
              className: "number",
              render: formatPrice,
            },
            {
              title: "Last order",
              dataIndex: "last_order",
              className: "date",
              render: (time) => (time ? formatDate(time) : "–"),
            },
          ]}
        />
      </div>
      <CustomerDrawer
        phone={openPhone}
        onClose={() => setOpenPhone(undefined)}
        onChange={reload}
      />
    </>
  );
};

export default Customers;
