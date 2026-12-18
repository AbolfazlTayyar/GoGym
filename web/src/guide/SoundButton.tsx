import { useState } from "react";
import { SoundOffIcon, SoundOnIcon } from "../components/icons";
import { isMuted, setMuted } from "./chime";
import s from "./Guide.module.css";

export function SoundButton() {
  const [muted, setState] = useState(isMuted);
  const toggle = () => {
    setMuted(!muted);
    setState(!muted);
  };
  return (
    <button
      type="button"
      className={s.sound}
      aria-label="صدای راهنما"
      aria-pressed={!muted}
      onClick={toggle}
    >
      {muted ? <SoundOffIcon /> : <SoundOnIcon />}
    </button>
  );
}
