import { useState, type ComponentProps } from "react";
import { EyeIcon, EyeOffIcon } from "./icons";
import s from "./PasswordField.module.css";
import { TextField } from "./TextField";

// A password input with the eye that shows what was typed.
export function PasswordField(props: ComponentProps<typeof TextField>) {
  const [shown, setShown] = useState(false);
  return (
    <TextField
      type={shown ? "text" : "password"}
      ltr
      {...props}
      trailing={
        <button
          type="button"
          className={s.eye}
          aria-label={shown ? "پنهان کردن رمز" : "نمایش رمز"}
          aria-pressed={shown}
          onClick={() => setShown(!shown)}
        >
          {shown ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      }
    />
  );
}
