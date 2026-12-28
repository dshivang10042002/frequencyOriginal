import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { FriendAction } from "@/components/people/FriendAction";
import { SafetyActions } from "@/components/people/SafetyActions";
import { Waveform } from "@/components/voice/Waveform";
import { useAvatarUrl } from "@/hooks/useAuth";
import type { PresentMember, PresenceStatus } from "@/hooks/useChannelPresence";
import { cn } from "@/lib/utils";

export function StatusDot({ status, className }: { status: PresenceStatus; className?: string }) {
  return (
    <span
      role="img"
      aria-label={status === "online" ? "Online" : "Idle"}
      className={cn(
        "block size-3 rounded-full ring-2 ring-card",
        status === "online" ? "bg-emerald-500" : "bg-muted-foreground/50",
        className,
      )}
    />
  );
}

function MemberRow({
  member,
  isSelf,
  onAir,
  speaking,
}: {
  member: PresentMember;
  isSelf: boolean;
  onAir: boolean;
  speaking: boolean;
}) {
  const url = useAvatarUrl(member.avatarPath);
  return (
    <li className="flex items-center gap-3 py-3">
      <div className="relative">
        {onAir && (
          <span
            className="absolute -inset-1 animate-pulse rounded-full ring-2 ring-red-500"
            aria-hidden="true"
          />
        )}
        <Avatar className="size-10">
          {url && <AvatarImage src={url} alt="" />}
          <AvatarFallback className="font-serif text-sm">
            {member.name.slice(0, 1).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <StatusDot status={member.status} className="absolute -bottom-0.5 -right-0.5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          {member.name}
          {isSelf && <span className="ml-1.5 text-xs text-muted-foreground">(you)</span>}
        </p>
        <p className="text-xs text-muted-foreground">
          {member.status === "online" ? "Online" : "In channel · idle"}
        </p>
      </div>
      {!isSelf && (
        <>
          <SafetyActions userId={member.userId} />
          <span className="sm:hidden">
            <FriendAction userId={member.userId} compact />
          </span>
          <span className="hidden sm:block">
            <FriendAction userId={member.userId} />
          </span>
        </>
      )}
      {onAir && (
        <span className="flex items-center gap-2 text-red-500">
          <Waveform active={speaking} />
          <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-semibold tracking-[0.2em] text-white">
            ON AIR
          </span>
        </span>
      )}
    </li>
  );
}

export function PresenceList({
  members,
  selfId,
  liveMicIds,
  speakingIds,
}: {
  members: PresentMember[];
  selfId: string | null;
  /** members who currently have their mic open (several can at once) */
  liveMicIds?: ReadonlySet<string> | undefined;
  /** identities LiveKit currently reports as producing audio */
  speakingIds?: ReadonlySet<string> | undefined;
}) {
  if (members.length === 0) {
    return <p className="py-6 text-sm text-muted-foreground">Nobody on air yet.</p>;
  }
  return (
    <ul className="divide-y divide-border/60">
      {members.map((m) => (
        <MemberRow
          key={m.userId}
          member={m}
          isSelf={m.userId === selfId}
          onAir={liveMicIds?.has(m.userId) ?? false}
          speaking={speakingIds?.has(m.userId) ?? false}
        />
      ))}
    </ul>
  );
}
