import { getClientCareRequests, getClientOrderPage } from "@/features/orders/queries";
import { canWithdrawCareRequest, careRequestSection, careStateWord } from "@/features/orders/care-request";
import CareRequestForm from "./care-request-form";
import WithdrawCareRequest from "./withdraw-care-request";
import { ORDERS_UNAVAILABLE } from "@/features/orders/rules";
import {
  accountHref,
  accountOrderNotices,
  chooseClientAccount,
  clientKindLabel,
  orderFormAccess,
  shiftLabelShown,
} from "@/features/orders/client-kind";
import { radiusLine, shiftLabelLine } from "@/features/orders/rules";
import { clientCoverLines } from "@/features/orders/offer-rules";
import { PAGE_LABEL } from "@/lib/auth/nav";
import { getClientInvoices } from "@/features/invoices/queries";
import { CLIENT_VOID_TEXT, formatChf, INVOICE_LABEL, stateLabel } from "@/features/invoices/rules";
import OrderForm from "./order-form";

// BK-a (brief docs/agents/briefs/BK.md; ADR-194): the client's order page (Auftraggeber-Ansicht). Synthetic data only
// (Phase A). The form writes nothing; «Bestätigen & Absenden» is the only write, checked again by the database.
export default async function OrderPage({ searchParams }: PageProps<"/order">) {
  const { konto } = await searchParams;
  const data = await getClientOrderPage();
  // AG-1 S1 (T-3, AG-L4): never silently the first account; the choice is made against her own list only.
  const choice = chooseClientAccount(data.accounts, konto);
  if (choice.state === "none") {
    return (
      <main className="mx-auto grid max-w-2xl gap-4 p-4">
        <h1 className="text-2xl font-bold">{PAGE_LABEL.order}</h1>
        <p data-testid="order-no-account">Ihr Zugang ist keinem Auftraggeber-Konto zugeordnet.</p>
      </main>
    );
  }
  if (choice.state === "choose") {
    return (
      <main className="mx-auto grid w-full max-w-2xl min-w-0 gap-4 p-4">
        <h1 className="text-2xl font-bold">{PAGE_LABEL.order}</h1>
        <section aria-labelledby="order-choose-heading" className="grid gap-2" data-testid="order-account-choice">
          <h2 id="order-choose-heading" className="text-lg font-bold">Für welchen Auftraggeber bestellen Sie?</h2>
          <p className="text-sm text-secondary">Sie handeln für mehrere Auftraggeber-Konten. Bitte zuerst eines wählen.</p>
          <ul className="grid gap-2">
            {choice.accounts.map((a) => (
              <li key={a.id}>
                <a href={accountHref(a.id)} data-testid="order-account-option" data-kind={a.client_kind}
                  className="grid min-h-11 gap-0.5 rounded-lg border border-stone-200 bg-white p-3 text-sm underline-offset-2 hover:underline">
                  <span className="break-words font-semibold">{a.display_name}</span>
                  <span className="text-secondary">{clientKindLabel(a.client_kind)}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>
    );
  }
  if (choice.state === "foreign") {
    return (
      <main className="mx-auto grid max-w-2xl gap-4 p-4">
        <h1 className="text-2xl font-bold">{PAGE_LABEL.order}</h1>
        <p role="alert" data-testid="order-account-foreign">Dieses Auftraggeber-Konto ist Ihrem Zugang nicht zugeordnet.</p>
        <p><a href="/order" className="underline">{choice.several ? "Konto wählen" : "Zu Ihrem Konto"}</a></p>
      </main>
    );
  }
  const { account, several } = choice;
  const access = orderFormAccess(account.client_kind);
  const showShiftLabel = shiftLabelShown(account.client_kind);
  // AG-1 S1: only the chosen account's orders; the notices never print another account's figures.
  const orders = data.orders === null ? null : data.orders.filter((o) => o.client_account_id === account.id);
  const notices = data.orders === null ? null : accountOrderNotices(data.orders.length, data.orderCounts, several);
  // BK-f (0156): sent invoices of this client account only (client_invoices); read-only.
  const invoices = (await getClientInvoices()).filter((i) => i.client_account_id === account.id);
  // AG-2 S2, S3: the care request section per kind; her requests of the chosen account only.
  const care = careRequestSection(account.client_kind);
  const careRequests = care.state === "open"
    ? (await getClientCareRequests())?.filter((r) => r.client_account_id === account.id) ?? null
    : [];
  return (
    <main className="mx-auto grid w-full max-w-2xl min-w-0 gap-6 p-4">
      <header className="grid gap-1">
        <h1 className="text-2xl font-bold">{PAGE_LABEL.order}</h1>
        <p className="text-sm text-secondary" data-testid="order-account" data-kind={account.client_kind}>
          {account.display_name} · {clientKindLabel(account.client_kind)} · synthetische Daten
        </p>
        {several && <p className="text-sm"><a href="/order" className="underline" data-testid="order-account-switch">Anderes Konto wählen</a></p>}
      </header>
      {/* AG-1 S2 (T-1, T-7): the form only for a kind that orders; a closed kind is said, the form is not rendered. */}
      {access.state === "open" ? (
        <OrderForm
          accountId={account.id}
          showShiftLabel={showShiftLabel}
          today={data.today}
          postcodes={data.postcodes}
          activities={data.activities}
        />
      ) : (
        <p role="status" data-testid="order-closed" data-reason={access.reason}
          className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm font-semibold text-amber-950">
          {access.text}
        </p>
      )}
      {/* AG-2 S3 (FE-175, AG-Q1, AG-Q5): household asks for care for herself; a hospital ward reports a discharge. Both
          become intake referrals, never orders; the locked options are shown, and refused by the database too. */}
      {care.state === "open" && (
        <section aria-labelledby="care-request-heading" className="grid gap-2" data-testid="care-request" data-kind={care.kind}>
          <h2 id="care-request-heading" className="text-lg font-bold">{care.title}</h2>
          <p className="text-sm">{care.lead}</p>
          <CareRequestForm accountId={account.id} kind={care.kind} today={data.today} postcodes={data.postcodes} />
          <ul className="grid gap-1" aria-label="Noch gesperrt">
            {care.locked.map((t) => (
              <li key={t} data-testid="care-request-locked"
                className="rounded-lg border border-amber-400 bg-amber-50 p-2 text-sm text-amber-950">{t}</li>
            ))}
          </ul>
          <h3 className="text-base font-bold">Ihre Anfragen{careRequests === null ? "" : ` (${careRequests.length})`}</h3>
          {careRequests === null && (
            <p role="alert" data-testid="care-requests-failed" className="rounded-lg border border-rose-300 bg-rose-50 p-2 text-sm font-semibold text-rose-800">
              Ihre Anfragen konnten gerade nicht geladen werden. Bitte die Seite neu laden.
            </p>
          )}
          {careRequests !== null && careRequests.length === 0 && <p className="text-sm text-secondary">Noch keine Anfrage gesendet.</p>}
          {careRequests !== null && careRequests.length > 0 && (
            <ul className="grid gap-2" data-testid="care-requests">
              {careRequests.map((r) => (
                <li key={r.request_id} data-testid="care-request-row" data-state={r.state}
                  className="grid gap-0.5 rounded-lg border border-stone-200 bg-white p-3 text-sm">
                  <p role="status" className="font-semibold">{careStateWord(r.state)}</p>
                  <p>{r.postcode} {r.place_name} · ab {dayText(r.wished_start)}</p>
                  {/* AG-2 (migration 0263): only before a case exists; the database decides again under the row lock. */}
                  {canWithdrawCareRequest(r.state) && <WithdrawCareRequest requestId={r.request_id} />}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <section aria-label="Ihre Aufträge" className="grid gap-2">
        {/* ORDER-F1 (b): a failed list read shows here only, never as «Noch kein Auftrag» or a count of 0. */}
        <h2 className="text-lg font-bold">Ihre Aufträge{orders === null ? "" : ` (${orders.length})`}</h2>
        {orders === null && (
          <p role="alert" data-testid="client-orders-failed" className="rounded-lg border border-rose-300 bg-rose-50 p-2 text-sm font-semibold text-rose-800">
            {ORDERS_UNAVAILABLE}
          </p>
        )}
        {/* ORDER-CAP OC4: a cut list is said in text, never shown as a full-looking list; OC3: older orders counted. */}
        {notices?.incomplete && (
          <p role="alert" data-testid="client-orders-incomplete" className="rounded-lg border border-rose-300 bg-rose-50 p-2 text-sm font-semibold text-rose-800">
            {notices.incomplete}
          </p>
        )}
        {orders !== null && orders.length === 0 && !notices?.older && <p className="text-sm text-secondary">Noch kein Auftrag bestätigt.</p>}
        {orders !== null && orders.length === 0 && notices?.older && <p className="text-sm text-secondary">Kein laufender, kommender oder kürzlich beendeter Auftrag.</p>}
        {orders !== null && <ul className="grid gap-2" data-testid="client-orders">
          {orders.map((o) => {
            // BK-c2 (F-1, UXR-223, CGR-226 (a); template §4): the status first, then the order facts. The database
            // decides the state (`client_orders()`); no team count, no other team, no decline or exclusion reason.
            const cover = clientCoverLines(o);
            return (
              <li key={o.id} className="grid gap-1 rounded-lg border border-stone-200 bg-white p-3 text-sm" data-order-id={o.id}>
                <div role="status" className="grid gap-0.5">
                  <p data-testid="order-cover-state" className="font-semibold">{cover.headline}</p>
                  {cover.detail && <p data-testid="order-cover-detail">{cover.detail}</p>}
                </div>
                <p className="break-words font-semibold">{o.sentence}</p>
                {showShiftLabel && shiftLabelLine(o.shift_label) && <p>{shiftLabelLine(o.shift_label)}</p>}
                <p>{radiusLine(o.radius_km)}</p>
              </li>
            );
          })}
        </ul>}
        {notices?.older && <p data-testid="client-orders-older" className="text-sm text-secondary">{notices.older}</p>}
      </section>
      <section aria-labelledby="client-invoices-heading" className="grid gap-2" data-testid="client-invoices">
        {/* BK-f (contract 2026-11-20 06:39 point 2 (g)): read-only; team name, never a member name or a tag. */}
        <h2 id="client-invoices-heading" className="text-lg font-bold">Rechnungen ({invoices.length})</h2>
        <p data-testid="invoice-label" className="rounded-lg border border-amber-400 bg-amber-50 p-2 text-xs font-semibold text-amber-950">
          {INVOICE_LABEL}
        </p>
        {invoices.length === 0 && <p className="text-sm text-secondary">Noch keine Rechnung erhalten.</p>}
        <ul className="grid gap-2">
          {invoices.map((i) => (
            <li key={i.id} data-testid="client-invoice" data-state={i.state} className="grid gap-1 rounded-lg border border-stone-200 bg-white p-3 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold">{dayText(i.visit_date)} · {i.team_name}</p>
                <p className="text-xs font-bold">{stateLabel(i.state, "client")}</p>
              </div>
              <p>
                {i.hours === null ? "–" : Number(i.hours).toFixed(2)} Std. × {formatChf(i.price_per_hour)} ={" "}
                <span data-testid="client-invoice-amount" className="font-bold">{formatChf(i.amount_chf)}</span>
              </p>
              {i.state === "void" && <p className="text-xs">{CLIENT_VOID_TEXT}</p>}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

function dayText(iso: string | null) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}
