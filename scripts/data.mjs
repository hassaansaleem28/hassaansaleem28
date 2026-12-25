// Live data: every pull request I opened on a public repo I don't own.
const QUERY = `query($q: String!, $after: String) {
  search(query: $q, type: ISSUE, first: 100, after: $after) {
    pageInfo { hasNextPage endCursor }
    nodes {
      ... on PullRequest {
        number title url createdAt mergedAt
        repository { nameWithOwner isPrivate }
      }
    }
  }
}`;

async function search(q, token) {
  const endpoint = process.env.GITHUB_GRAPHQL_URL || "https://api.github.com/graphql";
  const found = [];
  let after = null;
  do {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { authorization: `bearer ${token}`, "content-type": "application/json", "user-agent": "profile-readme" },
      body: JSON.stringify({ query: QUERY, variables: { q, after } }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    const body = await res.json();
    if (body.errors?.length) throw new Error(body.errors[0].message);
    const page = body.data.search;
    found.push(...page.nodes.filter((n) => n?.number && !n.repository.isPrivate));
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (after);
  return found;
}

export async function fetchData(user, token) {
  const base = `author:${user} type:pr -user:${user}`;
  const merged = await search(`${base} is:merged`, token);
  const open = await search(`${base} is:open`, token);
  const slim = (n) => ({
    repo: n.repository.nameWithOwner,
    number: n.number,
    title: n.title,
    url: n.url,
    opened: n.createdAt,
    ...(n.mergedAt && { merged: n.mergedAt }),
  });
  return { merged: merged.map(slim), open: open.map(slim) };
}
