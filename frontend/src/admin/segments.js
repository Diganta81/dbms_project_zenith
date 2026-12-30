// The rules are in the database view customer_summary.
export const segments = {
  vip: {
    label: "VIP",
    color: "purple",
    help: "5 or more orders, or Rs. 20,000 or more spent.",
  },
  returning: {
    label: "Returning",
    color: "green",
    help: "2 to 4 orders.",
  },
  new: { label: "New", color: "blue", help: "1 order." },
  inactive: {
    label: "Inactive",
    color: "gold",
    help: "No order in the last 90 days.",
  },
  "no orders": {
    label: "No orders",
    color: "default",
    help: "Has an account but never ordered.",
  },
};
