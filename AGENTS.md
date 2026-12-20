<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** (No longer used: photo reading now goes through the
  `read-sheet` Supabase Edge Function with Gemini.)
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Report cards are produced only by filling the school's own `.xlsx` files fetched from `public/templates/` (`src/engine/xlsx.ts`); never generate substitute templates or switch to a spreadsheet-writing library. The one approved exception: while a level's own file is missing, stretch another of the school's files with extra subject rows (`STRETCH_FROM` in the engine). Why: layout, borders and colours must stay identical to the school's files.
- AI photo reading runs in the Supabase Edge Function `supabase/functions/read-sheet` (Google Gemini, key in the `GEMINI_API_KEY` Supabase secret); the browser calls it through `supabase.functions.invoke` (`src/lib/read-sheet.functions.ts`). No user-supplied API key. Why: teachers must not need their own key.
- App state lives in the browser's localStorage under one key; pure rules stay in `src/lib/state.ts` and are covered by `src/test/rules.test.ts`.
