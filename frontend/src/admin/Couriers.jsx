import { Form, Input, Modal, Table } from "antd";
import { save, useLoad } from "./api.js";

const Couriers = ({ open, onClose }) => {
  const { data, reload } = useLoad(open ? "/couriers" : null);
  const [form] = Form.useForm();

  const add = async (values) => {
    if (await save("POST", "/couriers", values, "Courier added")) {
      form.resetFields();
      reload();
    }
  };
  const toggle = async (courier) => {
    const body = { ...courier, active: !courier.active };
    if (await save("POST", `/couriers/${courier.id}`, body)) reload();
  };

  return (
    <Modal title="Couriers" open={open} footer={null} onCancel={onClose}>
      <Table
        size="small"
        rowKey="id"
        pagination={false}
        dataSource={data || []}
        locale={{ emptyText: "No couriers yet" }}
        columns={[
          {
            title: "Name",
            dataIndex: "name",
            render: (name, { active }) => (active ? name : `${name} (stopped)`),
          },
          { title: "Phone", dataIndex: "phone_number" },
          { title: "On the way", dataIndex: "on_the_way" },
          {
            title: "",
            key: "actions",
            render: (_, courier) => (
              <button
                type="button"
                className="text-link"
                onClick={() => toggle(courier)}
              >
                {courier.active ? "Stop using" : "Use again"}
              </button>
            ),
          },
        ]}
      />
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        className="mt-6"
        onFinish={add}
      >
        <div className="form-grid">
          <Form.Item
            name="name"
            label="New courier"
            rules={[
              { required: true, whitespace: true, message: "Enter a name" },
            ]}
          >
            <Input maxLength={100} />
          </Form.Item>
          <Form.Item name="phone_number" label="Phone number">
            <Input maxLength={20} />
          </Form.Item>
        </div>
        <button type="submit" className="btn">
          Add courier
        </button>
      </Form>
    </Modal>
  );
};

export default Couriers;
