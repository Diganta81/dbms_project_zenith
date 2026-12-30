import { Link } from "react-router-dom";
import AuthCard from "./AuthCard.jsx";

const AfterSignup = () => (
  <AuthCard title="Account created" text="You can log in now.">
    <Link className="btn btn-block" to="/login">
      Log in
    </Link>
  </AuthCard>
);

export default AfterSignup;
