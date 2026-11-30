import { memo, useDeferredValue, useMemo } from "react";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Building2, ChevronDown, House, Landmark } from "lucide-react";
import type { Account, Entry } from "../game/cityEconomy";
import { Button, ListRow } from "./ui";

export type AccountsSection = Account | "all";
const accounts = [
  { id: "treasury", label: "Treasury", icon: Landmark },
  { id: "households", label: "Household savings", icon: House },
  { id: "businesses", label: "Business cash", icon: Building2 },
] as const;
const ledgerNames = { treasury: "Treasury", households: "Households", businesses: "Businesses", outside: "Outside the island" };
const money = (amount: number) => (amount < 0 ? "−" : "") + "$" + Math.round(Math.abs(amount)).toLocaleString();
const signedMoney = (amount: number) => (amount > 0 ? "+" : "") + money(amount);

function entryDirection(entry: Entry, account: AccountsSection) {
  if (account === "all") {
    if (entry.from === "outside") return "incoming";
    if (entry.to === "outside") return "outgoing";
    return "internal";
  }
  if (entry.to === account) return "incoming";
  if (entry.from === account) return "outgoing";
  return undefined;
}

const AccountLedger = memo(function AccountLedger({ ledger, account, visibleRows, onShowOlder }: {
  ledger: Entry[];
  account: AccountsSection;
  visibleRows: number;
  onShowOlder: () => void;
}) {
  const deferredLedger = useDeferredValue(ledger);
  const entries = useMemo(() => [...deferredLedger].reverse().flatMap(entry => {
    const direction = entryDirection(entry, account);
    return direction ? [{ entry, direction }] : [];
  }).sort((a, b) => b.entry.time - a.entry.time), [deferredLedger, account]);
  const newest = entries.slice(0, visibleRows);
  return (
    <section className="ui-panel-card ui-account-ledger" id="city-account-ledger" aria-label="Recent transactions">
      <h4>Recent transactions</h4>
      {!newest.length && <p className="ui-card-meta">Payments will appear as the city operates.</p>}
      {([
        ["incoming", "Inflows", ArrowDownLeft],
        ["outgoing", "Outflows", ArrowUpRight],
        ["internal", "City transfers", ArrowLeftRight],
      ] as const).map(([kind, title, Icon]) => {
        const group = newest.filter(({direction}) => direction === kind);
        return group.length > 0 && <section className="ui-account-flow" key={kind} aria-label={title}>
          <h5>{title}</h5>
          <ul className="ui-list ui-account-transactions">
            {group.map(({ entry }) => <li key={entry.time + "|" + entry.label + "|" + entry.from + "|" + entry.to}>
              <ListRow icon={<Icon size={16} aria-hidden="true" />} title={entry.label}
                subtitle={ledgerNames[entry.from] + " → " + ledgerNames[entry.to]}
                trailing={<strong className={"ui-account-value is-" + kind}>{kind === "internal"
                  ? money(entry.amount) : signedMoney(kind === "incoming" ? entry.amount : -entry.amount)}</strong>} />
            </li>)}
          </ul>
        </section>;
      })}
      {entries.length > visibleRows && <Button small label="Show older transactions" icon={<ChevronDown size={16} aria-hidden="true" />} onClick={onShowOlder} />}
    </section>
  );
});

export function AccountsReport({ balances, total, previousDay, netPerSecond, ledger, section, visibleRows, onSection, onShowOlder, milestones }: {
  balances: Record<Account, number>;
  total: number;
  previousDay: number;
  netPerSecond: number;
  ledger: Entry[];
  section: AccountsSection;
  visibleRows: number;
  onSection: (section: AccountsSection) => void;
  onShowOlder: () => void;
  milestones: React.ReactNode;
}) {
  return (
    <div className="ui-accounts">
      <div className="ui-account-overview">
        <span>City wealth <strong>{money(total)}</strong></span>
        <small>{signedMoney(total - previousDay)} today</small>
      </div>
      <div className="ui-list" role="group" aria-label="Account balances">
        {accounts.map(({id, label, icon: Icon}) => <Button key={id} className="ui-balance-row" small
          icon={<Icon size={18} aria-hidden="true" />} aria-controls="city-account-ledger" aria-pressed={section === id}
          label={<>{label}<strong>{money(balances[id])}</strong></>}
          onClick={() => onSection(section === id ? "all" : id)} />)}
        <ListRow title="Net flow" subtitle="Treasury estimate per second"
          trailing={<strong className="ui-account-value">{signedMoney(netPerSecond)}/s</strong>} />
      </div>
      {section !== "all" && <p>Showing {ledgerNames[section].toLowerCase()} activity.</p>}
      <AccountLedger ledger={ledger} account={section} visibleRows={visibleRows} onShowOlder={onShowOlder} />
      {milestones}
    </div>
  );
}
