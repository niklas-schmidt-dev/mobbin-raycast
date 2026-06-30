import { Action, ActionPanel, Clipboard, Detail, Icon, openExtensionPreferences, showToast, Toast } from "@raycast/api";
import { useCallback, useEffect, useState } from "react";
import { MOBBIN_ICON } from "./lib/assets";
import { connectMobbinOAuth } from "./lib/oauth-connect";
import { clearMobbinOAuthState, getMobbinOAuthStatus } from "./lib/oauth-provider";
import { getPreferences, hasApiKey } from "./lib/preferences";
import { getErrorMessage } from "./lib/errors";
import { appendDebugLog, clearDebugLogs, getDebugLogText } from "./lib/debug-log";

type OAuthStatus = Awaited<ReturnType<typeof getMobbinOAuthStatus>>;

export default function Command() {
  const preferences = getPreferences();
  const [status, setStatus] = useState<OAuthStatus>();
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setStatus(await getMobbinOAuthStatus());
    setIsLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function connectOAuth() {
    const toast = await showToast({ style: Toast.Style.Animated, title: "Connecting Mobbin OAuth" });
    try {
      await appendDebugLog("manage-auth.connect.action");
      await connectMobbinOAuth(preferences);
      toast.style = Toast.Style.Success;
      toast.title = "Mobbin OAuth connected";
    } catch (error) {
      toast.style = Toast.Style.Failure;
      toast.title = "OAuth connection failed";
      toast.message = getErrorMessage(error);
    } finally {
      await refresh();
    }
  }

  async function disconnectOAuth() {
    await clearMobbinOAuthState();
    await refresh();
    await showToast({ style: Toast.Style.Success, title: "Mobbin OAuth disconnected" });
  }

  async function copyDebugLogs() {
    await Clipboard.copy(await getDebugLogText());
    await showToast({ style: Toast.Style.Success, title: "Copied Mobbin debug logs" });
  }

  async function clearLogs() {
    await clearDebugLogs();
    await showToast({ style: Toast.Style.Success, title: "Cleared Mobbin debug logs" });
  }

  const isOAuthMode = preferences.authMode === "oauth-mcp";
  const oauthConnected = Boolean(status?.hasClientInformation && status.hasTokens);
  const authLines = isOAuthMode
    ? [
        `**Current mode:** OAuth MCP`,
        `**OAuth setup:** ${oauthConnected ? "Connected" : "Connect OAuth MCP to register the client and store tokens."}`,
        `**OAuth client registered:** ${status?.hasClientInformation ? "Yes" : "No"}`,
        `**OAuth tokens stored:** ${status?.hasTokens ? "Yes" : "No"}`,
        `**OAuth tokens expired:** ${status?.isExpired === undefined ? "Unknown" : status.isExpired ? "Yes" : "No"}`,
        "",
        "OAuth MCP does not need a Mobbin API key. Use **Connect OAuth MCP** in this command to configure it.",
      ]
    : [
        `**Current mode:** REST API key`,
        `**API key configured:** ${hasApiKey(preferences) ? "Yes" : "No"}`,
        "",
        "REST mode uses the Mobbin API key from Raycast extension preferences.",
      ];

  const markdown = ["# Mobbin Auth", "", ...authLines].join("\n");

  return (
    <Detail
      isLoading={isLoading}
      markdown={markdown}
      actions={
        <ActionPanel>
          {isOAuthMode ? <Action title="Connect OAuth MCP" icon={MOBBIN_ICON} onAction={connectOAuth} /> : null}
          <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
          {!isOAuthMode ? <Action title="Switch to OAuth MCP" icon={Icon.Link} onAction={openExtensionPreferences} /> : null}
          {isOAuthMode ? (
            <Action title="Disconnect OAuth MCP" icon={Icon.XMarkCircle} style={Action.Style.Destructive} onAction={disconnectOAuth} />
          ) : null}
          <Action title="Refresh Status" icon={Icon.ArrowClockwise} onAction={refresh} />
          <Action title="Copy Debug Logs" icon={Icon.Clipboard} onAction={copyDebugLogs} />
          <Action title="Clear Debug Logs" icon={Icon.Trash} style={Action.Style.Destructive} onAction={clearLogs} />
        </ActionPanel>
      }
    />
  );
}
