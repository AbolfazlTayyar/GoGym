import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { changePassword } from "../api/auth";
import { fieldErrors } from "../api/client";
import { focusNextOnEnter } from "../lib/focusNext";
import { BigButton } from "./BigButton";
import { BottomSheet } from "./BottomSheet";
import s from "./ChangePasswordSheet.module.css";
import { PasswordField } from "./PasswordField";

type ChangePasswordSheetProps = {
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
};

export function ChangePasswordSheet({ open, onClose, onChanged }: ChangePasswordSheetProps) {
  return (
    <BottomSheet open={open} onClose={onClose} title="تغییر رمز عبور">
      {open && <ChangePasswordForm onChanged={onChanged} />}
    </BottomSheet>
  );
}

function ChangePasswordForm({ onChanged }: { onChanged: () => void }) {
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  // Caught before sending: empty fields, and a repeat the API never sees.
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const save = useMutation({
    mutationFn: () => changePassword(current, password),
    onSuccess: onChanged,
  });
  const apiErrors = fieldErrors(save.error);
  const errors = { ...apiErrors, ...formErrors };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!current) found.current_password = "رمز فعلی را وارد کنید.";
    if (!password) found.new_password = "رمز جدید را وارد کنید.";
    if (!repeat) found.repeat = "رمز جدید را دوباره وارد کنید.";
    else if (password && repeat !== password) found.repeat = "با رمز جدید یکی نیست.";
    setFormErrors(found);
    if (Object.keys(found).length > 0) {
      save.reset();
      return;
    }
    save.mutate();
  };

  return (
    <form onSubmit={onSubmit} onKeyDown={focusNextOnEnter} noValidate>
      <div className={s.fields}>
        <PasswordField
          label="رمز فعلی"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          error={errors.current_password}
        />
        <PasswordField
          label="رمز جدید"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.new_password}
        />
        <PasswordField
          label="تکرار رمز جدید"
          autoComplete="new-password"
          value={repeat}
          onChange={(e) => setRepeat(e.target.value)}
          error={errors.repeat}
        />
      </div>
      {save.isError && Object.keys(apiErrors).length === 0 && (
        <p className={s.error} role="alert">
          {save.error.message}
        </p>
      )}
      <div className={s.acts}>
        <BigButton type="submit" disabled={save.isPending}>
          ذخیره
        </BigButton>
      </div>
    </form>
  );
}
