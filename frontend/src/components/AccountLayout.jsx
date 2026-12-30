import { NavLink, Outlet } from "react-router-dom";
import "../styles/customerProfile.css";

const AccountLayout = () => (
  <div className="container page">
    <div className="page-title">
      <h1>My account</h1>
    </div>
    <div className="account">
      <nav className="account-nav" aria-label="Account">
        <NavLink to="/customerProfile">Profile</NavLink>
        <NavLink to="/orderHistory">Orders</NavLink>
        <NavLink to="/paymentHistory">Payments</NavLink>
      </nav>
      <Outlet />
    </div>
  </div>
);

export default AccountLayout;
