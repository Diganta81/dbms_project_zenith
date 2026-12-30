import { Input } from "antd";
import { useEffect, useState } from "react";

// Searches when the user presses Enter or clears the box.
const SearchBox = ({ value = "", placeholder, onSearch }) => {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <Input.Search
      className="admin-search"
      allowClear
      placeholder={placeholder}
      aria-label={placeholder}
      value={text}
      onChange={(event) => setText(event.target.value)}
      onSearch={(entered) => onSearch(entered.trim())}
    />
  );
};

export default SearchBox;
