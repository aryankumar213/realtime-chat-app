import { getSession } from "@/lib/auth";
import { getActiveAiProvider } from "@/lib/ai";
import {
  getChannelMessages,
  getChannelTasks,
  getUsersRoster,
  getVisibleChannels,
} from "@/lib/chat";
import { RelayWorkspace } from "@/components/RelayWorkspace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getSession();
  const [channels, users] = await Promise.all([
    getVisibleChannels(session?.userId),
    getUsersRoster(),
  ]);

  const defaultChannelId = channels[0]?.id ?? "ch-general";
  const [messages, tasks] = await Promise.all([
    getChannelMessages(defaultChannelId, null),
    getChannelTasks(defaultChannelId),
  ]);

  return (
    <RelayWorkspace
      initialUser={session}
      initialChannels={channels}
      initialUsers={users}
      initialMessages={messages}
      initialTasks={tasks}
      aiProvider={getActiveAiProvider()}
    />
  );
}
