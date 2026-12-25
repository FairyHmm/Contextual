import type { RunSettings } from "./run";

// How long each method is measured.

export interface SettingsProps {
  settings: Pick<RunSettings, "mode" | "seconds" | "frames" | "repeats">;
  disabled: boolean;
  onSettings: (patch: Partial<RunSettings>) => void;
}

export function Settings(props: SettingsProps) {
  const s = props.settings;
  const time = s.mode === "time";
  return (
    <fieldset disabled={props.disabled}>
      <details>
        <summary>
          settings: {time ? `${s.seconds} s` : `${s.frames} frames`} ×{" "}
          {s.repeats}
        </summary>
        <label class="field">
          <span>Measure</span>
          <select
            id="mode"
            value={s.mode}
            onChange={ev => {
              props.onSettings({
                mode: ev.currentTarget.value === "frames" ? "frames" : "time",
              });
            }}
          >
            <option value="time">by time (as seen)</option>
            <option value="frames">by frames (JS cost)</option>
          </select>
        </label>
        <label class="field">
          <span>{time ? "Seconds" : "Frames"}</span>
          <input
            type="range"
            min={time ? 1 : 60}
            max={time ? 15 : 1200}
            step={time ? 1 : 60}
            value={time ? s.seconds : s.frames}
            onInput={ev => {
              const v = Number(ev.currentTarget.value);
              props.onSettings(time ? { seconds: v } : { frames: v });
            }}
          />
          <b class="n">{time ? s.seconds : s.frames}</b>
        </label>
        <label class="field">
          <span>Repeats</span>
          <input
            id="repeats"
            type="range"
            min={1}
            max={5}
            value={s.repeats}
            onInput={ev => {
              props.onSettings({ repeats: Number(ev.currentTarget.value) });
            }}
          />
          <b class="n">{s.repeats}</b>
        </label>
      </details>
    </fieldset>
  );
}
