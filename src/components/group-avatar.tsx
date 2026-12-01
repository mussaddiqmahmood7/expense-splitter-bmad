export function GroupAvatar({ emoji, color }: { emoji: string; color: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-11 shrink-0 items-center justify-center rounded-lg text-2xl"
      style={{ backgroundColor: color }}
    >
      {emoji}
    </span>
  );
}
