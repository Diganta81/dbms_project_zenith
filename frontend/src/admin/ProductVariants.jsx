import { Form, Input, InputNumber, Modal, Popconfirm, Table } from "antd";
import { useState } from "react";
import { Link } from "react-router-dom";
import { formatPrice } from "../config/format.js";
import { save } from "./api.js";

const ProductVariants = ({ product, path, onChange }) => {
  const [editing, setEditing] = useState(); // {} for a new variant
  const [form] = Form.useForm();

  const open = (variant) => {
    form.resetFields();
    form.setFieldsValue({ price_extra: 0, stock: 0, ...variant });
    setEditing(variant);
  };
  const submit = async (values) => {
    const target = editing.id ? `/variants/${editing.id}` : `${path}/variants`;
    if (await save("POST", target, values)) {
      setEditing(undefined);
      onChange();
    }
  };
  const remove = async (variant) => {
    if (
      await save("DELETE", `/variants/${variant.id}`, null, "Variant deleted")
    ) {
      onChange();
    }
  };

  return (
    <section className="card">
      <h2>Variants</h2>
      <p className="muted mb-4">
        For example sizes or colours. Customers have to choose one.
      </p>
      {product.variant_list.length > 0 && (
        <Table
          size="small"
          className="mb-4"
          rowKey="id"
          pagination={false}
          dataSource={product.variant_list}
          columns={[
            { title: "Name", dataIndex: "name" },
            {
              title: "Price",
              dataIndex: "price_extra",
              render: (extra) => formatPrice(product.discounted_price + extra),
            },
            { title: "Stock", dataIndex: "stock" },
            {
              title: "",
              key: "actions",
              render: (_, variant) => (
                <div className="row-actions">
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => open(variant)}
                  >
                    Edit
                  </button>
                  <Popconfirm
                    title="Delete this variant?"
                    okText="Delete"
                    onConfirm={() => remove(variant)}
                  >
                    <button type="button" className="text-link">
                      Delete
                    </button>
                  </Popconfirm>
                </div>
              ),
            },
          ]}
        />
      )}
      <div className="admin-actions items-center">
        <button
          type="button"
          className="btn btn-outline btn-small"
          onClick={() => open({})}
        >
          Add variant
        </button>
        {product.variant_list.length > 0 && (
          <Link
            className="text-link"
            to={`/admin/inventory?search=${product.product_id}`}
          >
            Change stock
          </Link>
        )}
      </div>

      <Modal
        title={editing?.id ? "Edit variant" : "Add variant"}
        open={Boolean(editing)}
        okText="Save"
        onOk={form.submit}
        onCancel={() => setEditing(undefined)}
      >
        {!editing?.id && product.variant_list.length === 0 && (
          <p className="muted mb-4">
            From now on the stock is counted per variant. The current stock of{" "}
            {product.stock} is set to 0, so divide it over the variants.
          </p>
        )}
        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          onFinish={submit}
        >
          <Form.Item
            name="name"
            label="Name"
            rules={[
              { required: true, whitespace: true, message: "Enter a name" },
            ]}
          >
            <Input maxLength={100} placeholder="Size M" />
          </Form.Item>
          <Form.Item name="price_extra" label="Extra price (Rs.)">
            <InputNumber min={0} precision={0} />
          </Form.Item>
          {!editing?.id && (
            <Form.Item name="stock" label="Number in stock">
              <InputNumber min={0} precision={0} />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </section>
  );
};

export default ProductVariants;
