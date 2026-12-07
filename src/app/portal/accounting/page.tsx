import { AccountingBoard } from "@/components/portal/AccountingBoard";

/**
 * Page in src/app/portal/accounting.
 * Renders the sales ledger. The board reads the shared invoices and holds the store and date filters.
 */
export default function AccountingPage() {
  return <AccountingBoard />;
}
