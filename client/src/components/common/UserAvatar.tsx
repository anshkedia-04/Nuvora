interface UserAvatarProps {
  name: string;
  avatar?: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-8 w-8 text-xs',
  lg: 'h-10 w-10 text-sm',
};

export function UserAvatar({ name, avatar, size = 'md' }: UserAvatarProps) {
  const initials =
    avatar && avatar.length <= 2
      ? avatar
      : name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((part) => part.charAt(0).toUpperCase())
          .join('') || 'U';

  return (
    <div
      title={name}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[#CFE4FF] font-bold text-[#141517] ring-1 ring-black/5 ${SIZE_CLASSES[size]}`}
    >
      {initials}
    </div>
  );
}
