import { UserOutlined } from "@ant-design/icons";
import { Avatar } from "antd";
import { imageUrl } from "../config/config.js";
import { formatPrice } from "../config/format.js";
import { useData } from "./Datacontext.jsx";

const ProfilePage = () => {
  const { customerData } = useData();
  const customer = customerData[0];
  const facts = [
    ["Phone number", customer.phone_number],
    ["E-mail", customer.e_mail],
    ["Gender", customer.gender],
    ["Balance", formatPrice(customer.balance)],
  ].filter(([, value]) => value);

  return (
    <section className="card">
      <div className="profile-head">
        <Avatar
          size={88}
          src={customer.image && imageUrl(customer.image)}
          icon={<UserOutlined />}
        />
        <h2>{customer.name}</h2>
      </div>
      <dl className="profile-facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};

export default ProfilePage;
