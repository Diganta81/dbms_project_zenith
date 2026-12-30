import {
  Form,
  Input,
  InputNumber,
  Modal,
  Segmented,
  Select,
  Table,
  Tag,
} from "antd";
import { useState } from "react";
import { formatDate } from "../config/format.js";
import { paging, save, useFilters, useLoad } from "./api.js";
import ProductCell from "./ProductCell.jsx";
import SearchBox from "./SearchBox.jsx";
import StockLabel from "./StockLabel.jsx";

const reasons = {
  restock: "New delivery",
  damaged: "Damaged or lost",
  correction: "Correction",
  order: "Order",
  cancelled: "Order cancelled",
  returned: "Returned by customer",
  opening: "Starting stock",
};
const toOptions = (keys) =>
  keys.map((value) => ({ value, label: reasons[value] }));

const History = ({ filters }) => {
  const { values, change, query } = filters;
  const { data, loading } = useLoad(`/inventory/history?${query}`);
  return (
    <>
      <div className="admin-filters">
        <Select
          aria-label="Reason"
          placeholder="All reasons"
          allowClear
          value={values.reason}
          options={toOptions(Object.keys(reasons))}
          onChange={(reason) => change({ reason })}
        />
        {values.product_id && (
          <button
            type="button"
            className="text-link"
            onClick={() =>
              change({ product_id: undefined, shop_license: undefined })
            }
          >
            Show all products
          </button>
        )}
      </div>
      <div className="admin-table">
        <Table
          rowKey="id"
          loading={loading}
          dataSource={data?.rows}
          pagination={paging(data, filters)}
          columns={[
            {
              title: "Date",
              dataIndex: "time",
              className: "date",
              render: formatDate,
            },
            {
              title: "Product",
              dataIndex: "product_name",
              render: (name, row) => (
                <>
                  <p>{name}</p>
                  <p className="muted">
                    {row.variant_name && `${row.variant_name}, `}
                    {row.shop_name}
                  </p>
                </>
              ),
            },
            {
              title: "Change",
              dataIndex: "change",
              className: "number",
              render: (value) => (value > 0 ? `+${value}` : value),
            },
            {
              title: "Stock after",
              dataIndex: "stock_after",
              className: "number",
            },
            {
              title: "Reason",
              dataIndex: "reason",
              render: (reason, row) => (
                <>
                  <p>{reasons[reason] || reason}</p>
                  <p className="muted">{row.note}</p>
                </>
              ),
            },
            {
              title: "By",
              dataIndex: "changed_by",
              render: (name) => name || "–",
            },
          ]}
        />
      </div>
    </>
  );
};

const Stock = ({ filters }) => {
  const { values, change, query } = filters;
  const { data, loading, reload } = useLoad(`/inventory?${query}`);
  const [adjusting, setAdjusting] = useState();
  const [form] = Form.useForm();
  const amount = Form.useWatch("amount", form) || 0;
  const direction = Form.useWatch("direction", form);
  const after =
    (adjusting?.stock || 0) + (direction === "remove" ? -amount : amount);

  const open = (row) => {
    form.resetFields();
    form.setFieldsValue({
      direction: "add",
      reason: "restock",
      low_stock_limit: row.low_stock_limit,
    });
    setAdjusting(row);
  };

  const submit = async ({
    direction: way,
    amount: number,
    low_stock_limit,
    reason,
    note,
  }) => {
    const { product_id, shop_license, variant_id } = adjusting;
    const target = { product_id, shop_license };
    if (number) {
      const saved = await save("POST", "/inventory/adjust", {
        ...target,
        variant_id,
        change: way === "remove" ? -number : number,
        reason,
        note,
      });
      if (!saved) return;
    }
    if (low_stock_limit !== adjusting.low_stock_limit) {
      const saved = await save("POST", "/inventory/limit", {
        ...target,
        low_stock_limit,
      });
      if (!saved) return;
    }
    setAdjusting(undefined);
    reload();
  };

  return (
    <>
      <div className="admin-filters">
        <SearchBox
          placeholder="Name, brand or product id"
          value={values.search}
          onSearch={(search) => change({ search })}
        />
        <Select
          aria-label="Stock"
          value={values.stock || ""}
          onChange={(stock) => change({ stock })}
          options={[
            { value: "", label: "All products" },
            { value: "low", label: "Low in stock" },
            { value: "out", label: "Out of stock" },
          ]}
        />
      </div>
      <div className="admin-table">
        <Table
          rowKey={(row) =>
            `${row.product_id}/${row.shop_license}/${row.variant_id}`
          }
          loading={loading}
          dataSource={data?.rows}
          pagination={paging(data, filters)}
          columns={[
            {
              title: "Product",
              dataIndex: "product_name",
              render: (name, row) => (
                <ProductCell
                  image={row.image}
                  name={name}
                  detail={row.variant_name}
                />
              ),
            },
            { title: "Shop", dataIndex: "shop_name" },
            {
              title: "Stock",
              dataIndex: "stock",
              render: (stock, row) => (
                <>
                  <StockLabel
                    stock={stock}
                    limit={row.variant_id ? 0 : row.low_stock_limit}
                  />
                  {!row.availability && <Tag>Not on sale</Tag>}
                </>
              ),
            },
            {
              title: "Warn at",
              dataIndex: "low_stock_limit",
              className: "number",
            },
            {
              title: "",
              key: "actions",
              render: (_, row) => (
                <div className="row-actions">
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => open(row)}
                  >
                    Adjust
                  </button>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() =>
                      change({
                        view: "history",
                        product_id: row.product_id,
                        shop_license: row.shop_license,
                        search: undefined,
                        stock: undefined,
                      })
                    }
                  >
                    History
                  </button>
                </div>
              ),
            },
          ]}
        />
      </div>

      <Modal
        title="Adjust stock"
        open={Boolean(adjusting)}
        okText="Save"
        okButtonProps={{ disabled: after < 0 }}
        onOk={form.submit}
        onCancel={() => setAdjusting(undefined)}
      >
        <p className="mb-4">
          {adjusting?.product_name}
          {adjusting?.variant_name && ` (${adjusting.variant_name})`}
        </p>
        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          onFinish={submit}
        >
          <div className="form-grid">
            <Form.Item name="direction" label="What happened?">
              <Segmented
                block
                options={[
                  { value: "add", label: "Add" },
                  { value: "remove", label: "Remove" },
                ]}
                onChange={(value) =>
                  form.setFieldValue(
                    "reason",
                    value === "add" ? "restock" : "damaged",
                  )
                }
              />
            </Form.Item>
            <Form.Item
              name="amount"
              label="How many?"
              extra={`Stock: ${adjusting?.stock}, after this: ${after}`}
            >
              <InputNumber min={0} precision={0} />
            </Form.Item>
            <Form.Item name="reason" label="Reason">
              <Select
                options={toOptions(
                  direction === "remove"
                    ? ["damaged", "correction"]
                    : ["restock", "correction"],
                )}
              />
            </Form.Item>
            <Form.Item
              name="low_stock_limit"
              label="Warn at or below"
              rules={[{ required: true, message: "Enter a number" }]}
            >
              <InputNumber min={0} precision={0} />
            </Form.Item>
            <Form.Item className="wide" name="note" label="Note (optional)">
              <Input maxLength={200} />
            </Form.Item>
          </div>
        </Form>
      </Modal>
    </>
  );
};

const Inventory = () => {
  const filters = useFilters();
  const view = filters.values.view === "history" ? "history" : "stock";
  return (
    <>
      <div className="page-title">
        <h1>Inventory</h1>
        <Segmented
          value={view}
          options={[
            { value: "stock", label: "Stock" },
            { value: "history", label: "History" },
          ]}
          onChange={(value) =>
            filters.change({
              view: value === "history" ? value : undefined,
              search: undefined,
              stock: undefined,
              product_id: undefined,
              shop_license: undefined,
              reason: undefined,
            })
          }
        />
      </div>
      {view === "history" ? (
        <History filters={filters} />
      ) : (
        <Stock filters={filters} />
      )}
    </>
  );
};

export default Inventory;
