import { TableAuditBoard } from "@/components/floor/TableAuditBoard";

type TableAuditPageProps = {
  params: Promise<{ tableId: string }>;
};

/**
 * Page in src/app/portal/tables/[tableId]/audit.
 * The destination of a table QR code. The board reads that table's invoices.
 */
export default async function TableAuditPage({ params }: TableAuditPageProps) {
  const { tableId } = await params;
  return <TableAuditBoard tableId={tableId} />;
}
