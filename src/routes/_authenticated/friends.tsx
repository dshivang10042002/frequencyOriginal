import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, MessageCircle, Search, UserMinus } from "lucide-react";

import { PagePlaceholder } from "@/components/PagePlaceholder";
import { FriendAction } from "@/components/people/FriendAction";
import { PersonAvatar } from "@/components/people/PersonAvatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { useChatActions } from "@/hooks/useChatActions";
import { useFriends } from "@/hooks/useFriends";
import { useProfiles } from "@/hooks/useProfiles";
import { supabase } from "@/integrations/supabase/client";
import { personName, type PersonLite } from "@/lib/chat";

export const Route = createFileRoute("/_authenticated/friends")({
  head: () => ({
    meta: [
      { title: "Friends — Frequency" },
      {
        name: "description",
        content: "Find people, send friend requests, and message your friends on Frequency.",
      },
      { property: "og:title", content: "Friends — Frequency" },
      { property: "og:description", content: "Your friends and friend requests." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FriendsPage,
});

function PersonRow({ person, right }: { person: PersonLite | undefined; right: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-3">
      <PersonAvatar person={person} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{personName(person)}</p>
        {person?.username && (
          <p className="truncate text-xs text-muted-foreground">@{person.username}</p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">{right}</div>
    </li>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-8 text-center text-sm text-muted-foreground">{children}</p>;
}

function FindPeople({ me }: { me: string }) {
  const [text, setText] = useState("");
  const [term, setTerm] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setTerm(text), 300);
    return () => clearTimeout(t);
  }, [text]);

  // strip characters that mean something in a PostgREST filter
  const clean = term.trim().replace(/[%,()*"\\]/g, "");

  const results = useQuery({
    queryKey: ["people-search", clean],
    enabled: clean.length >= 2,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .not("username", "is", null)
        .neq("id", me)
        .or(`username.ilike."${clean}%",display_name.ilike."%${clean}%"`)
        .order("username", { ascending: true })
        .limit(20);
      if (error) throw error;
      return data as PersonLite[];
    },
  });

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search by username or name"
          aria-label="Search people"
          className="pl-9"
          maxLength={40}
        />
      </div>

      <div className="mt-2" aria-live="polite">
        {clean.length < 2 ? (
          <Empty>Type at least 2 letters to find people on Frequency.</Empty>
        ) : results.isLoading ? (
          <div className="flex justify-center py-8 text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
          </div>
        ) : results.isError ? (
          <Empty>Couldn&apos;t search right now. Try again.</Empty>
        ) : (results.data ?? []).length === 0 ? (
          <Empty>No one found for &ldquo;{clean}&rdquo;.</Empty>
        ) : (
          <ul className="divide-y divide-border/60">
            {(results.data ?? []).map((p) => (
              <PersonRow key={p.id} person={p} right={<FriendAction userId={p.id} />} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function FriendsPage() {
  const { user } = useAuth();
  const me = user?.id ?? null;
  const friends = useFriends(me);
  const { startDm } = useChatActions();
  const [tab, setTab] = useState("friends");
  const [removing, setRemoving] = useState<string | null>(null);

  const incomingIds = friends.incoming.map((r) => r.requester_id);
  const outgoingIds = friends.outgoing.map((r) => r.addressee_id);
  const people = useProfiles([...friends.friendIds, ...incomingIds, ...outgoingIds]);

  const sortedFriends = useMemo(
    () =>
      [...friends.friendIds].sort((a, b) =>
        personName(people.get(a)).localeCompare(personName(people.get(b))),
      ),
    [friends.friendIds, people],
  );

  const requestCount = incomingIds.length;
  const removingPerson = removing ? people.get(removing) : undefined;

  return (
    <PagePlaceholder
      eyebrow="Friends"
      title="Your people"
      description="Find people, send friend requests, and chat with the ones who say yes. You can start a group from your friends too."
    >
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="friends">
            Friends{friends.friendIds.length > 0 && ` (${friends.friendIds.length})`}
          </TabsTrigger>
          <TabsTrigger value="requests">
            Requests
            {requestCount > 0 && (
              <span className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">
                {requestCount}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="find">Find people</TabsTrigger>
        </TabsList>

        <TabsContent value="friends" className="mt-4">
          {friends.isLoading ? (
            <div className="flex justify-center py-8 text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
            </div>
          ) : sortedFriends.length === 0 ? (
            <div className="flex flex-col items-center gap-4 py-10 text-center">
              <p className="text-sm text-muted-foreground">
                No friends yet. Search for people you&apos;ve met in channels and add them.
              </p>
              <Button variant="hero" onClick={() => setTab("find")}>
                Find people
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {sortedFriends.map((id) => (
                <PersonRow
                  key={id}
                  person={people.get(id)}
                  right={
                    <>
                      <Button
                        size="sm"
                        variant="quiet"
                        disabled={startDm.isPending}
                        onClick={() => startDm.mutate(id)}
                      >
                        <MessageCircle className="size-4" /> Message
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Remove ${personName(people.get(id))} from friends`}
                        title="Remove friend"
                        onClick={() => setRemoving(id)}
                      >
                        <UserMinus className="size-4" />
                      </Button>
                    </>
                  }
                />
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="requests" className="mt-4 space-y-8">
          <section>
            <p className="eyebrow">Received</p>
            {incomingIds.length === 0 ? (
              <Empty>No new requests.</Empty>
            ) : (
              <ul className="mt-2 divide-y divide-border/60">
                {incomingIds.map((id) => (
                  <PersonRow
                    key={id}
                    person={people.get(id)}
                    right={
                      <>
                        <Button
                          size="sm"
                          variant="hero"
                          disabled={friends.respond.isPending}
                          onClick={() => friends.respond.mutate({ requesterId: id, accept: true })}
                        >
                          Accept
                        </Button>
                        <Button
                          size="sm"
                          variant="quiet"
                          disabled={friends.respond.isPending}
                          onClick={() => friends.respond.mutate({ requesterId: id, accept: false })}
                        >
                          Decline
                        </Button>
                      </>
                    }
                  />
                ))}
              </ul>
            )}
          </section>
          <section>
            <p className="eyebrow">Sent</p>
            {outgoingIds.length === 0 ? (
              <Empty>You haven&apos;t sent any requests.</Empty>
            ) : (
              <ul className="mt-2 divide-y divide-border/60">
                {outgoingIds.map((id) => (
                  <PersonRow
                    key={id}
                    person={people.get(id)}
                    right={
                      <>
                        <span className="text-xs text-muted-foreground">Pending</span>
                        <Button
                          size="sm"
                          variant="quiet"
                          disabled={friends.cancel.isPending}
                          onClick={() => friends.cancel.mutate(id)}
                        >
                          Cancel
                        </Button>
                      </>
                    }
                  />
                ))}
              </ul>
            )}
          </section>
        </TabsContent>

        <TabsContent value="find" className="mt-4">
          {me && <FindPeople me={me} />}
        </TabsContent>
      </Tabs>

      <AlertDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {personName(removingPerson)}?</AlertDialogTitle>
            <AlertDialogDescription>
              You&apos;ll stop being friends and can&apos;t message each other until you add each
              other again. Your old messages stay in your chat history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep friend</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (removing) friends.remove.mutate(removing);
                setRemoving(null);
              }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PagePlaceholder>
  );
}
