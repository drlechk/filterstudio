# Local API, Swagger and MCP

[Filterstudio](../../README.md) · [Open the editor](https://drlechk.github.io/filterstudio/?studio) · [Manual](https://drlechk.github.io/filterstudio/?manual)

The [static website](https://drlechk.github.io/filterstudio/) runs without this server. To automate your own workspace, [check out the project](../development/README.md) and run the server locally.

Build and start the server from the project directory:

```sh
npm ci
npm run build
npm start
```

Keep this process running while using an LLM app. It serves both the editor and the API on **127.0.0.1:4310**:

| Address | Purpose |
| --- | --- |
| [http://127.0.0.1:4310/](http://127.0.0.1:4310/) | Editor with live API/MCP connection |
| [http://127.0.0.1:4310/docs](http://127.0.0.1:4310/docs) | Swagger UI, schemas and interactive **Try it out** (`/swagger` also works) |
| [http://127.0.0.1:4310/openapi.json](http://127.0.0.1:4310/openapi.json) | OpenAPI 3.1 specification |
| `http://127.0.0.1:4310/mcp` | MCP Streamable HTTP endpoint |
| [http://127.0.0.1:4310/api/health](http://127.0.0.1:4310/api/health) | Server health |

There is **no login, OAuth, bearer token or API key**. Leave authentication fields empty in clients. Swagger's scripts and styles are served locally. MCP uses stateless Streamable HTTP; it does not provide the older `/sse` transport. A separate stdio entry point supports desktop clients and forwards requests to this same running server.

For development, run `npm run dev:server` and `npm run dev` in two terminals. Vite proxies the API and browser connection to port 4310. Open the Vite URL; its header changes to **API/MCP connected** when the connection succeeds. The production editor connects when served by `npm start`. Static hosting and `npm run preview` remain browser-only.

`PORT` changes the server port and `HOST` changes the bind address. The default listens only on the local computer. Browser requests are checked for trusted host/origin; this is not user authentication. If intentionally binding to a network interface, include its hostname/IP in `FILTERSTUDIO_ALLOWED_HOSTS` (comma-separated). Everyone who can reach such an unauthenticated server can use its API and control connected editor tabs. The stdio bridge accepts `FILTERSTUDIO_URL`, for example `http://127.0.0.1:4311`; update client URLs and the Vite proxy in `vite.config.ts` if changing the port during development.

### Available operations

REST routes and MCP tools share input schemas, validation and the browser's calculation engine. Swagger documents the full request/response schemas and error responses. All frequencies are **Hz**, resistances **ohms**, inductances **henries**, and capacitances **farads**. LC blocks use `value` for inductance and `value2` for capacitance. Calculations keep floating-point precision; display precision does not round stored values.

| MCP tool | Effect |
| --- | --- |
| `create_filter` | Design a new filter and open it in a new active tab in one call; optional `windowId` selects the browser window |
| `synthesize_filter` | Return a project and synthesis notes; optional tolerance-mask design |
| `validate_filter` | Validate a project and check circuit continuity |
| `analyze_filter` | ABCD/S matrices, normalized polynomials, LaTeX and numeric samples |
| `round_filter` | Return a project with explicitly rounded component values |
| `list_filter_windows` | Connected browser windows, their tab IDs, names and revisions |
| `get_filter_tab` | Actual project, draft controls, revision and undo/redo state |
| `open_filter_tab` | Open a project in a new active tab |
| `select_filter_tab` | Switch the active tab |
| `replace_filter_tab` | Replace the project, including layout and connections |
| `update_filter_component` | Change component values, label or connection |
| `round_filter_tab` | Round physical component values in the editor |
| `set_filter_display_precision` | Set label precision to 1–15 digits or `"full"` |
| `undo_filter_tab`<br>`redo_filter_tab` | Undo or redo one edit |

**REST endpoints**

Each MCP tool maps to the following HTTP method and route:

| MCP tool | REST endpoint |
| --- | --- |
| `create_filter` | `POST /api/filters` |
| `synthesize_filter` | `POST /api/filters/synthesize` |
| `validate_filter` | `POST /api/filters/validate` |
| `analyze_filter` | `POST /api/filters/analyze` |
| `round_filter` | `POST /api/filters/round` |
| `list_filter_windows` | `GET /api/windows` |
| `get_filter_tab` | `GET /api/windows/{windowId}/tabs/{tabId}` |
| `open_filter_tab` | `POST /api/windows/{windowId}/tabs` |
| `select_filter_tab` | `POST /api/windows/{windowId}/tabs/{tabId}/select` |
| `replace_filter_tab` | `PUT /api/windows/{windowId}/tabs/{tabId}` |
| `update_filter_component` | `PATCH /api/windows/{windowId}/tabs/{tabId}/components/{componentId}` |
| `round_filter_tab` | `POST /api/windows/{windowId}/tabs/{tabId}/round` |
| `set_filter_display_precision` | `POST /api/windows/{windowId}/tabs/{tabId}/precision` |
| `undo_filter_tab` | `POST /api/windows/{windowId}/tabs/{tabId}/undo` |
| `redo_filter_tab` | `POST /api/windows/{windowId}/tabs/{tabId}/redo` |

`synthesize_filter`, `validate_filter`, `analyze_filter`, and `round_filter` work without an open browser and do not modify live tabs. For browser control, open the local editor. Use `create_filter` for a new filter; to edit an existing filter, call `list_filter_windows`, then `get_filter_tab`. Include the returned `revision` as **`expectedRevision`** for each edit, rounding operation, precision change, undo or redo. Revisions also track ungenerated parameter drafts. A stale revision returns **409**; read the tab again before deciding to retry. Avoid overwriting a pending draft unless intended: project edits reset the draft controls to the resulting project settings. Browser writes complete only after the editor acknowledges them. Project edits create undo steps and mark the project unsaved. Opening or creating a new tab preserves existing tabs and their drafts; the new tab has its own history.

The server does **not** persist projects or write project files. Save through the editor's JSON export or save the `project` object returned by the API. Browser windows disappear from the API when disconnected; reloading the page creates new IDs and loses unsaved tabs, just like standalone use. Keep the editor open while an LLM works on it. A timeout reports an unknown outcome: read the current state before repeating a write.

### Creating a new filter

Open the editor at `http://127.0.0.1:4310/`, then call **`create_filter`** through MCP or **`POST /api/filters`** through REST. The filter is calculated and opened as a new active tab in one call; no existing project or tab ID is required. An empty object `{}` creates the default fifth-order Butterworth low-pass at 1 kHz and 50 Ω. To specify a design:

```sh
curl -sS http://127.0.0.1:4310/api/filters \
  -H 'Content-Type: application/json' \
  -d '{"name":"New 2 MHz band-pass","settings":{"family":"chebyshev","response":"bandpass","order":7,"cutoff":2000000,"bandwidth":500000,"impedance":50,"ripple":0.5},"componentPrecision":"full"}'
```

Use the same JSON object as the arguments to the MCP tool `create_filter`. The optional `tolerance` object works just as in `synthesize_filter` and determines the filter settings and order from a tolerance mask. All [synthesis limits](../algorithms/README.md#filter-synthesis) apply, including prototype orders up to 100 for Butterworth/Chebyshev I, up to 20 for Bessel/Legendre, even orders 2–100 for Linkwitz–Riley (`"family":"linkwitz-riley"`), odd orders up to 11 for Chebyshev II (`"family":"chebyshev2"`), and orders 2–19 for Cauer (even orders use class B or C). `componentPrecision` controls labels only; newly calculated component values retain their full precision.

When exactly one editor window is connected, `windowId` is selected automatically. If several are connected, call `list_filter_windows` or `GET /api/windows` and add `"windowId":"<chosen window ID>"` to the request. An ambiguous target returns **409**; no connected editor returns **503**, and an unknown explicit ID returns **404**. Browser creation is limited to 100 tabs per window; a full window returns **409** before sending a command.

The result is `{ "windowId": "...", "tab": { "id": "...", "revision": 0, "project": {...}, ... }, "notes": [...] }`. The returned tab is the new tab acknowledged by the editor, marked unsaved. Use `tab.project` for analysis/export and `windowId` plus `tab.id` to read or edit it. Each successful call creates another independent filter, even with identical parameters. After a timeout, list the tabs before retrying to avoid duplicates. Use `synthesize_filter` if only the calculated project is needed without an open editor, and `open_filter_tab` to open an existing project object.

For example, ask Codex or Claude: “Create a new seventh-order Chebyshev band-pass filter at 2 MHz with 500 kHz bandwidth in Filterstudio, keeping the existing filters.” The MCP server's instructions direct clients to `create_filter` for this workflow. Restart or reconnect an already-running MCP client after updating the server so its tool list includes the new action.

### Standalone calculation

Example synthesis request (no authentication headers):

```sh
curl -sS http://127.0.0.1:4310/api/filters/synthesize \
  -H 'Content-Type: application/json' \
  -d '{"name":"1 MHz low-pass","settings":{"family":"butterworth","response":"lowpass","order":5,"cutoff":1000000,"impedance":50},"componentPrecision":"full"}'

curl -sS http://127.0.0.1:4310/api/windows
```

The synthesis response is `{ "project": {...}, "notes": [...] }`. Send that **project object** to `/api/filters/analyze` as `{ "project": {...}, "frequencies": [100000,1000000,2000000] }`, or use `"sweep":{"min":100000,"max":10000000,"points":401}` instead of `frequencies`. Without either option analysis samples the reference frequency once. Sweep requests are limited to 2,001 samples and explicit frequency arrays to 128. Polynomial coefficients use ascending powers of $p=s/(2\pi f_{\mathrm{ref}})$. Singular or numerically unrepresentable results are `null` with a warning; the dB floor is −160.

Errors have the form `{ "error": { "status": 409, "message": "..." } }`. Common statuses are 400 (invalid input), 404 (window/tab/component missing), 409 (stale revision, another edit in progress, ambiguous target window or full window), 422 (unsupported or incomplete circuit), 503 (browser disconnected or no window connected), and 504 (acknowledgement timeout). HTTP JSON bodies are limited to 1 MB. In MCP these failures are tool results with `isError: true`; malformed MCP arguments may instead be reported by the protocol validator.

### Codex

Start Filterstudio as described above. Register the HTTP MCP server with the Codex CLI:

```sh
codex mcp add filterstudio --url http://127.0.0.1:4310/mcp
codex mcp list
```

Alternatively, add this entry to `~/.codex/config.toml` (merge it with existing configuration):

```toml
[mcp_servers.filterstudio]
url = "http://127.0.0.1:4310/mcp"
```

Codex's CLI and IDE extension use this MCP configuration. Restart the relevant session after changing configuration. No bearer-token environment variable or OAuth login is needed. See the [official Codex MCP documentation](https://developers.openai.com/codex/mcp/).

### Claude Code

Register a local HTTP server for your user:

```sh
claude mcp add --transport http --scope user filterstudio http://127.0.0.1:4310/mcp
claude mcp list
```

Start/restart Claude Code and use `/mcp` to inspect the connection. See the [official Claude Code MCP documentation](https://code.claude.com/docs/en/mcp).

### Claude Desktop (stdio)

Claude Desktop can launch the local stdio bridge. Build Filterstudio and keep `npm start` running. Merge the following into `claude_desktop_config.json`, replacing the example paths with your **absolute** paths:

```json
{
  "mcpServers": {
    "filterstudio": {
      "command": "/absolute/path/to/node",
      "args": ["/absolute/path/to/FilterStudio/dist-server/mcp-stdio.js"]
    }
  }
}
```

Configuration locations:

- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`

Find Node's executable with `command -v node` on macOS/Linux or `where node` on Windows. In Windows JSON, escape backslashes, for example `"C:\\Program Files\\nodejs\\node.exe"`. Keep any existing servers in the file and fully restart Claude Desktop. If using a different port, add `"env": { "FILTERSTUDIO_URL": "http://127.0.0.1:4311" }` alongside `command` and `args`.

The bridge uses stdout only for MCP messages and forwards all tool calls to the running HTTP server, so Desktop and HTTP clients see the same browser windows. Launch the **Node entry point directly**, rather than `npm run mcp` in a client configuration, to avoid npm's console banners in the protocol stream. The [official local MCP setup guide](https://modelcontextprotocol.io/docs/develop/connect-local-servers) describes Claude Desktop's configuration workflow.

Claude's web/remote connector feature connects from the cloud and cannot reach your computer's `127.0.0.1`. Use the local Desktop stdio integration or Claude Code for this local server; see [Claude's remote connector documentation](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp). Filterstudio requires no key, though your LLM app retains its own account and model-access requirements.

### VS Code and other MCP clients

For VS Code's built-in MCP support, add `.vscode/mcp.json` to the workspace:

```json
{
  "servers": {
    "filterstudio": {
      "type": "http",
      "url": "http://127.0.0.1:4310/mcp"
    }
  }
}
```

Use VS Code's MCP controls to start the server connection. This `servers` format belongs to VS Code, while Claude Desktop uses `mcpServers`. See the [official VS Code MCP documentation](https://code.visualstudio.com/docs/agent-customization/mcp-servers). Other local MCP clients can use either the Streamable HTTP URL or the same stdio `command`/`args`; select **no authentication**.

Example requests to an LLM app:

- “List my open Filterstudio tabs and analyze the current low-pass at 0.5, 1 and 2 MHz.”
- “Create a fifth-order Chebyshev low-pass at 1 MHz, 50 Ω and 0.5 dB ripple, and open it in a new tab.”
- “Read the tab named ‘Comparison’, change L1 to 4.7 µH and show the effect on S21.”
- “Set that tab's display to full precision. Then explicitly round its component values to three significant digits.”
- “Undo the last change in that filter tab.”

If no windows appear, open the editor on the local server and check for **API/MCP connected** in its header. The published GitHub Pages app is a separate static deployment and is not controlled by the local server. If a client reports connection refused, check `npm start`, the port and the absolute stdio paths. Tool discovery alone does not prove the stdio bridge can reach the HTTP server; call `list_filter_windows` to check it.
