import { useAuth } from "@/hooks/useAuth";
import { useChatRealtime } from "@/hooks/useChatRealtime";

/** Renders nothing. Keeps chat + friend data live for the signed-in user. */
export function ChatRealtimeBridge() {
  const { session } = useAuth();
  useChatRealtime(session?.user?.id ?? null);
  return null;
}
