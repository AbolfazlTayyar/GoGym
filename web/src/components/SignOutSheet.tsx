import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router";
import { logout, useCoach } from "../api/auth";
import { signInPath } from "../api/session";
import { guideState } from "../guide/state";
import { toPersianDigits } from "../lib/digits";
import { BigButton } from "./BigButton";
import { BottomSheet } from "./BottomSheet";
import { ChangePasswordSheet } from "./ChangePasswordSheet";
import s from "./SignOutSheet.module.css";
import { useSheet } from "./useSheet";

type SignOutSheetProps = {
  open: boolean;
  onClose: () => void;
  onPasswordChanged: () => void;
};

export function SignOutSheet({ open, onClose, onPasswordChanged }: SignOutSheetProps) {
  const password = useSheet("change-password");
  const coach = useCoach();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();

  // Replacing the sheet's history entry: the sheet closes, and back from the guide returns to home.
  const showGuide = () => {
    const { pathname, search, hash } = location;
    navigate({ pathname, search, hash }, { replace: true, state: guideState });
  };

  // Replacing the sheet's history entry, so back from sign-in doesn't reopen the app signed out.
  const signOut = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.clear();
      navigate(signInPath, { replace: true });
    },
  });

  const name = coach.data ? `${coach.data.first_name} ${coach.data.last_name}` : "حساب";

  // The password sheet and this one under it: two history entries. Both close, so the toast shows.
  const passwordChanged = () => {
    navigate(-2);
    onPasswordChanged();
  };

  return (
    <>
      <BottomSheet open={open} onClose={onClose} title={name}>
        {coach.data && <p className={s.phone}>{toPersianDigits(coach.data.phone)}</p>}
        <div className={s.item}>
          <BigButton outline onClick={showGuide}>
            راهنمای برنامه
          </BigButton>
        </div>
        <div className={s.item}>
          <BigButton outline onClick={password.show}>
            تغییر رمز عبور
          </BigButton>
        </div>
        <BigButton outline onClick={() => signOut.mutate()} disabled={signOut.isPending}>
          خروج از حساب
        </BigButton>
        {signOut.isError && (
          <p className={s.error} role="alert">
            {signOut.error.message}
          </p>
        )}
      </BottomSheet>
      <ChangePasswordSheet
        open={password.open}
        onClose={password.close}
        onChanged={passwordChanged}
      />
    </>
  );
}
