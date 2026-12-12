import { useState } from "react";
import { Icon } from "./Icons.jsx";

export function PasswordInput({ value, onChange, className = "", ...props }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className={className ? `password-field ${className}` : "password-field"}>
      <input
        {...props}
        type={visible ? "text" : "password"}
        value={value}
        onChange={onChange}
      />
      <button
        type="button"
        className="password-toggle"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
        title={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
      >
        <Icon name={visible ? "eyeOff" : "eye"} size={18} />
      </button>
    </div>
  );
}
