
const OWNER = "a99323744-creator";

const ALLOWED_REPOS = new Set([
  "nova-engine",
  "block-ops-game",
  "block-ops-server"
]);

const ALLOWED_ORIGIN = "https://nova-engine.a99323744.workers.dev";

function response(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    }
  });
}

async function githubRequest(url, token) {
  return fetch(url, {
    headers: {
      "Accept": "application/vnd.github+json",
      "Authorization": `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "NOVA-Engine"
    }
  });
}

function validPath(path) {
  if (!path) return true;

  return (
    !path.startsWith("/") &&
    !path.includes("\\") &&
    !path.split("/").some(part => part === ".." || part === "")
  );
}

async function handleApi(request, env) {
  const url = new URL(request.url);

  if (request.method === "OPTIONS") {
    return response({ ok: true });
  }

  if (request.method !== "GET") {
    return response({ error: "Method not allowed" }, 405);
  }

  if (url.pathname === "/api/health") {
    return response({
      ok: true,
      service: "NOVA GitHub API",
      mode: "read-only"
    });
  }

  if (!env.GITHUB_TOKEN) {
    return response({
      error: "GITHUB_TOKEN secret is not configured"
    }, 500);
  }

  const repo = url.searchParams.get("repo");
  const path = url.searchParams.get("path") || "";

  if (!ALLOWED_REPOS.has(repo)) {
    return response({ error: "Repository not allowed" }, 400);
  }

  if (!validPath(path)) {
    return response({ error: "Invalid file path" }, 400);
  }

  const encodedPath = path
    ? "/" + path.split("/").map(encodeURIComponent).join("/")
    : "";

  const apiUrl =
    `https://api.github.com/repos/${OWNER}/${repo}/contents${encodedPath}?ref=main`;

  const result = await githubRequest(apiUrl, env.GITHUB_TOKEN);

  if (!result.ok) {
    return response({
      error: "GitHub API request failed",
      status: result.status
    }, result.status);
  }

  const data = await result.json();

  if (url.pathname === "/api/github/tree") {
    if (!Array.isArray(data)) {
      return response({ error: "This path is not a directory" }, 400);
    }

    return response({
      repository: repo,
      path,
      files: data.map(item => ({
        name: item.name,
        path: item.path,
        type: item.type,
        size: item.size,
        sha: item.sha
      }))
    });
  }

  if (url.pathname === "/api/github/file") {
    if (Array.isArray(data) || !data.content) {
      return response({ error: "File not found or unsupported" }, 404);
    }

    const binary = Uint8Array.from(
      atob(data.content.replace(/\s/g, "")),
      char => char.charCodeAt(0)
    );

    const content = new TextDecoder().decode(binary);

    return response({
      repository: repo,
      name: data.name,
      path: data.path,
      sha: data.sha,
      content
    });
  }

  return response({ error: "API route not found" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    try {
      if (url.pathname.startsWith("/api/")) {
        return await handleApi(request, env);
      }

      return await env.ASSETS.fetch(request);
    } catch (error) {
      return response({
        error: "Internal server error"
      }, 500);
    }
  }
};
