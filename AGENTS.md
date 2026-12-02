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
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Every org-scoped table carries organization_id; RLS reads via current_org(), writes via is_org_admin(). Why: multi-org ready and role checks enforced in the database.
- Roles live only in user_roles; first signup becomes admin, others viewer; users cannot change their own role. Why: prevent privilege escalation.
- Audit rows are written by the audit_trigger on every org table; manual audit inserts only for extra context (reasons). Why: complete, tamper-resistant trail.
- Signed-in pages live under src/routes/_authenticated/ (client-only gate + app shell). Why: session is in localStorage.
- Calibration AI extraction and correction saves run in createServerFn (src/lib/calibration.functions.ts) with requireSupabaseAuth + has_role admin; confirm/revision are SECURITY DEFINER Postgres functions. Why: backend-enforced permissions and single-transaction confirmation.
- The calculation engine (src/lib/calibration-engine.ts) is deterministic, validates Error/U/criteria units, preserves U source per point, and is the only path that may set results; a DB trigger blocks result changes unless app.engine is set. Why: AI and admins never set PASS/FAIL directly, and uncertainty remains traceable.
- Certificate files live in the private `certificates` bucket at {org_id}/{record_id}/file and are opened only via short-lived signed URLs. Why: no public file URLs.
- Engine results are written only by the service-role-only apply_engine_result RPC, called from reanalyze/save server functions after the admin check; active/retired profiles and their criteria are immutable (new version = copy as draft) and activation goes through activate_calibration_profile. Why: criteria snapshots stay trustworthy and results can't be set from the browser.
- Notifications/due alerts are derived on read from equipment + records (src/lib/alerts.ts) with the warning window in system_settings `calibration_warning_days`. Why: alerts always match current data without a polling job.

- Admin row management uses authenticated server functions and SECURITY INVOKER RPCs with transaction-local audit reasons; server validation supplies system context for optional profile-edit/add-criterion reasons, while other actions still require user reasons; schedule cancellation/overrides live on equipment independently of equipment deletion. Why: RLS and audit stay atomic without requiring user input for routine profile edits and criterion additions.
