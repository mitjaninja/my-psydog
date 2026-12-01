import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const HOURS = [8, 9, 10, 12, 14, 17, 19, 20, 21, 22];
const OFF = 'off';
const ITEM = 'min-h-12 rounded-xl py-2.5 pr-11 pl-4 text-base [&>span:first-child]:right-4';

export function ReminderPicker(props: {
  id?: string;
  value: number | null;
  onChange: (hour: number | null) => void;
}) {
  return (
    <Select
      value={props.value === null ? OFF : String(props.value)}
      onValueChange={(v) => props.onChange(v === OFF ? null : Number(v))}
    >
      <SelectTrigger
        id={props.id}
        className="w-full rounded-xl bg-background text-base data-[size=default]:h-12"
      >
        <SelectValue />
      </SelectTrigger>
      {/* Шаг 41: список под полем на всю его ширину, крупные пункты под палец */}
      <SelectContent
        position="popper"
        sideOffset={6}
        className="w-(--radix-select-trigger-width) rounded-2xl p-1.5"
      >
        {HOURS.map((h) => (
          <SelectItem key={h} value={String(h)} className={ITEM}>
            {`${h}:00`}
          </SelectItem>
        ))}
        <SelectItem value={OFF} className={ITEM}>
          Без напоминаний
        </SelectItem>
      </SelectContent>
    </Select>
  );
}
