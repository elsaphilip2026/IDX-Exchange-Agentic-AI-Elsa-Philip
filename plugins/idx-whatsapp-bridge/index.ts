import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import { handleBeforeDispatch } from "./bridge.ts";

export default definePluginEntry({
  id: "idx-whatsapp-bridge",
  name: "IDX WhatsApp Bridge",
  description:
    "Routes authorized WhatsApp messages to the IDX Exchange orchestrator.",

  register(api) {
    api.on(
      "before_dispatch",
      async (event, context) => {
        const result = await handleBeforeDispatch(
          event,
          context
        );

        if (!result.handled) {
          return undefined;
        }

        return result;
      },
      {
        priority: 100,
        timeoutMs: 180000
      }
    );
  }
});
