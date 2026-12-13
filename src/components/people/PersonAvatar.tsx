import { Users } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAvatarUrl } from "@/hooks/useAuth";
import { personName, type PersonLite } from "@/lib/chat";
import { cn } from "@/lib/utils";

export function PersonAvatar({
  person,
  className,
}: {
  person: PersonLite | null | undefined;
  className?: string;
}) {
  const url = useAvatarUrl(person?.avatar_url);
  return (
    <Avatar className={cn("size-10 shrink-0", className)}>
      {url && <AvatarImage src={url} alt="" />}
      <AvatarFallback className="font-serif">
        {personName(person).slice(0, 1).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
}

export function GroupAvatar({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary",
        className,
      )}
      aria-hidden="true"
    >
      <Users className="size-1/2" />
    </span>
  );
}
