import { useState } from "react";
import { ColorPicker } from "./ColorPicker";

export function FormColorPicker({
  name,
  defaultValue,
  label,
}: {
  name: string;
  defaultValue: string;
  label: string;
}) {
  const [value, setValue] = useState(defaultValue);
  return (
    <div className="form-color-picker">
      <input type="hidden" name={name} value={value} />
      <ColorPicker value={value} onChange={setValue} label={label} />
    </div>
  );
}
