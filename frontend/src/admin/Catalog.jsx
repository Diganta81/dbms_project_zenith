import { Form, Input, Modal, Popconfirm, Select, Table } from "antd";
import { useState } from "react";
import { paging, save, useFilters, useLoad } from "./api.js";
import SearchBox from "./SearchBox.jsx";

const Actions = ({ products, onRename, onDelete }) => (
  <div className="row-actions">
    <button type="button" className="text-link" onClick={onRename}>
      Rename
    </button>
    {products === 0 && (
      <Popconfirm title="Delete this?" okText="Delete" onConfirm={onDelete}>
        <button type="button" className="text-link">
          Delete
        </button>
      </Popconfirm>
    )}
  </div>
);

const Catalog = () => {
  const filters = useFilters();
  const { values, change, query } = filters;
  const { data: categories, reload: reloadCategories } = useLoad("/categories");
  const {
    data: brands,
    loading,
    reload: reloadBrands,
  } = useLoad(`/brands?${query}`);
  const [dialog, setDialog] = useState(); // { title, path, isCategory, name }
  const [form] = Form.useForm();

  const reload = () => {
    reloadCategories();
    reloadBrands();
  };
  const open = (next, fields) => {
    form.resetFields();
    form.setFieldsValue(fields);
    setDialog(next);
  };
  const submit = async (entered) => {
    const body = dialog.brand
      ? { name: dialog.brand, new_name: entered.name }
      : entered;
    if (await save("POST", dialog.path, body)) {
      setDialog(undefined);
      reload();
    }
  };
  const remove = async (method, path, body) => {
    if (await save(method, path, body, "Deleted")) reload();
  };

  const main = categories?.filter(({ parent }) => parent === null) || [];
  const line = (category, products) => (
    <div className="category-line" key={category.sub_id}>
      <p className="name">
        {category.name} <span className="muted">({products})</span>
      </p>
      <Actions
        products={products}
        onRename={() =>
          open(
            {
              title: "Rename category",
              path: `/categories/${category.sub_id}`,
            },
            { name: category.name },
          )
        }
        onDelete={() => remove("DELETE", `/categories/${category.sub_id}`)}
      />
    </div>
  );

  return (
    <>
      <div className="page-title">
        <h1>Categories and brands</h1>
      </div>
      <div className="two-lists">
        <section className="card">
          <div className="card-head">
            <h2>Categories</h2>
            <button
              type="button"
              className="btn btn-small"
              onClick={() =>
                open({
                  title: "Add category",
                  path: "/categories",
                  isCategory: true,
                })
              }
            >
              Add category
            </button>
          </div>
          {main.map((category) => {
            const children = categories.filter(
              ({ parent }) => parent === category.sub_id,
            );
            const products = children.reduce(
              (sum, child) => sum + child.products,
              category.products,
            );
            return (
              <div className="category-group" key={category.sub_id}>
                {line(category, products)}
                {children.map((child) => line(child, child.products))}
              </div>
            );
          })}
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Brands</h2>
            <button
              type="button"
              className="btn btn-small"
              onClick={() => open({ title: "Add brand", path: "/brands" })}
            >
              Add brand
            </button>
          </div>
          <div className="admin-filters">
            <SearchBox
              placeholder="Search brands"
              value={values.search}
              onSearch={(search) => change({ search })}
            />
          </div>
          <Table
            size="small"
            rowKey="name"
            loading={loading}
            dataSource={brands?.rows}
            pagination={paging(brands, filters)}
            columns={[
              { title: "Name", dataIndex: "name" },
              { title: "Products", dataIndex: "products" },
              {
                title: "",
                key: "actions",
                render: (_, { name, products }) => (
                  <Actions
                    products={products}
                    onRename={() =>
                      open(
                        {
                          title: "Rename brand",
                          path: "/brands/rename",
                          brand: name,
                        },
                        { name },
                      )
                    }
                    onDelete={() => remove("POST", "/brands/delete", { name })}
                  />
                ),
              },
            ]}
          />
        </section>
      </div>

      <Modal
        title={dialog?.title}
        open={Boolean(dialog)}
        okText="Save"
        onOk={form.submit}
        onCancel={() => setDialog(undefined)}
      >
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
            <Input maxLength={100} />
          </Form.Item>
          {dialog?.isCategory && (
            <Form.Item
              name="parent"
              label="Part of"
              extra="Leave empty to add a main category. It shows in the shop once it has a subcategory."
            >
              <Select
                allowClear
                options={main.map(({ sub_id, name }) => ({
                  value: sub_id,
                  label: name,
                }))}
              />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </>
  );
};

export default Catalog;
