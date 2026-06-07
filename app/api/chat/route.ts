import { getServerSession } from "next-auth";
import { Octokit } from "@octokit/rest";

async function callGroq(messages: { role: string; content: string }[]) {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "llama3-70b-8192",
      messages,
      temperature: 0.7,
      max_tokens: 1024,
    }),
  });
  const data = await res.json();
  return data.choices?.[0]?.message?.content || "No response from AI.";
}

async function runTool(toolName: string, args: Record<string, any>, githubToken: string) {
  if (toolName === "list_github_repos") {
    const octokit = new Octokit({ auth: githubToken });
    const { data } = await octokit.repos.listForAuthenticatedUser({
      per_page: 20,
      sort: "updated",
    });
    return data
      .map((r) => `• ${r.full_name}${r.description ? ` — ${r.description}` : ""} (${r.private ? "private" : "public"})`)
      .join("\n");
  }

  if (toolName === "create_github_repo") {
    const octokit = new Octokit({ auth: githubToken });
    const { data } = await octokit.repos.createForAuthenticatedUser({
      name: args.name,
      description: args.description || "",
      private: args.private ?? false,
      auto_init: true,
    });
    return `✅ Repo created: ${data.html_url}`;
  }

  if (toolName === "list_vercel_projects") {
    const res = await fetch("https://api.vercel.com/v9/projects", {
      headers: { Authorization: `Bearer ${process.env.VERCEL_ACCESS_TOKEN}` },
    });
    const data = await res.json();
    if (!data.projects?.length) return "No Vercel projects found.";
    return data.projects
      .map((p: any) => `• ${p.name} — ${p.framework || "unknown framework"} — ${p.link?.type || ""}`)
      .join("\n");
  }

  if (toolName === "get_vercel_deployments") {
    const res = await fetch(
      `https://api.vercel.com/v6/deployments?limit=10${args.project ? `&projectId=${args.project}` : ""}`,
      { headers: { Authorization: `Bearer ${process.env.VERCEL_ACCESS_TOKEN}` } }
    );
    const data = await res.json();
    if (!data.deployments?.length) return "No deployments found.";
    return data.deployments
      .map((d: any) => `• ${d.name} — ${d.state} — ${d.url} — ${new Date(d.createdAt).toLocaleDateString()}`)
      .join("\n");
  }

  if (toolName === "query_supabase") {
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
    const { data, error } = await admin
      .from(args.table)
      .select(args.columns || "*")
      .limit(args.limit || 10);
    if (error) return `Error querying Supabase: ${error.message}`;
    return JSON.stringify(data, null, 2);
  }

  if (toolName === "list_supabase_tables") {
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
    const { data, error } = await admin
      .from("information_schema.tables")
      .select("table_name")
      .eq("table_schema", "public");
    if (error) return `Error: ${error.message}`;
    return data?.map((t: any) => `• ${t.table_name}`).join("\n") || "No tables found.";
  }

  return "Unknown tool.";
}

export async function POST(req: Request) {
  const session = await getServerSession();
  const { messages } = await req.json();
  const githubToken = (session as any)?.githubToken || "";

  const systemPrompt = `You are a personal AI dev assistant for Dennis. You have direct access to his GitHub, Vercel, and Supabase accounts.

When the user asks about repos, projects, deployments, or database data — use the appropriate tool by responding EXACTLY in this format:
TOOL: tool_name
ARGS: {"key": "value"}

Available tools:
- list_github_repos — list all GitHub repositories
- create_github_repo — create a new repo (args: name, description, private)
- list_vercel_projects — list all Vercel projects
- get_vercel_deployments — get recent deployments (args: project optional)
- query_supabase — query a table (args: table, columns, limit)
- list_supabase_tables — list all Supabase tables

If no tool is needed, just answer naturally. Be concise and helpful. You know Dennis is a developer building many projects.`;

  const fullMessages = [{ role: "system", content: systemPrompt }, ...messages];

  let reply = await callGroq(fullMessages);

  // Parse and execute tool calls
  if (reply.includes("TOOL:")) {
    const toolMatch = reply.match(/TOOL:\s*(\w+)/);
    const argsMatch = reply.match(/ARGS:\s*(\{[\s\S]*?\})/);
    const toolName = toolMatch?.[1];
    let args: Record<string, any> = {};

    try {
      if (argsMatch) args = JSON.parse(argsMatch[1]);
    } catch {}

    if (toolName) {
      const toolResult = await runTool(toolName, args, githubToken);
      reply = await callGroq([
        ...fullMessages,
        { role: "assistant", content: reply },
        {
          role: "user",
          content: `Tool result:\n${toolResult}\n\nNow give a clear, friendly response to the user based on this data.`,
        },
      ]);
    }
  }

  return Response.json({ reply });
}
