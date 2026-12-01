import { useCallback, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Eye, RefreshCw, Trash2, Undo2 } from 'lucide-react';
import { ApiError } from '@/services/api';
import { adminApi, type ListParams } from '../api';
import { DataTable, type Column } from '../components/DataTable';
import { Btn, Drawer, fmtDate, fmtINR, PageHeader, Pill, Shimmer, useConfirm, useToast } from '../components/ui';
import { useAuth } from '../auth';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = { id: number } & Record<string, any>;

const iconBtn = 'grid h-9 w-9 place-items-center rounded-lg text-forest hover:bg-cream';

function Detail({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-forest/5 rounded-2xl bg-white ring-1 ring-forest/5">
      {rows.map(([k, v]) => (
        <div key={k} className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[160px_1fr]">
          <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{k}</dt>
          <dd className="break-words text-sm text-charcoal">{v ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

function ExportButton({ endpoint, params }: { endpoint: string; params: ListParams }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const { page: _p, pageSize: _s, ...filters } = params;
  return (
    <Btn
      variant="outline"
      loading={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await adminApi.download(`${endpoint}/export.csv`, filters);
        } catch {
          toast('Export failed.', 'error');
        } finally {
          setBusy(false);
        }
      }}
    >
      <Download className="h-4 w-4" aria-hidden /> Export CSV
    </Btn>
  );
}

/** Shared status-change + delete logic for submission tables. */
function useSubmissionActions(key: string, endpoint: string) {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const refresh = useCallback(() => {
    void qc.invalidateQueries({ queryKey: [key] });
    void qc.invalidateQueries({ queryKey: ['dashboard'] });
  }, [qc, key]);
  const setStatus = async (id: number, status: string) => {
    try {
      await adminApi.put(`${endpoint}/${id}`, { status });
      toast('Status updated.');
      refresh();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Update failed.', 'error');
    }
  };
  const remove = async (id: number, label: string) => {
    if (!(await confirm({ title: 'Delete this record?', message: `${label} will be permanently deleted.`, confirmLabel: 'Delete', danger: true }))) return false;
    try {
      await adminApi.del(`${endpoint}/${id}`);
      toast('Deleted.');
      refresh();
      return true;
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Delete failed.', 'error');
      return false;
    }
  };
  return { setStatus, remove };
}

function StatusSelect({ value, options, onChange, label }: { value: string; options: string[]; onChange: (v: string) => void; label: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} onClick={(e) => e.stopPropagation()} className="min-h-9 rounded-lg border border-forest/10 bg-white px-2 text-xs font-semibold">
      {options.map((o) => (
        <option key={o} value={o}>
          {o.replace(/_/g, ' ').toLowerCase()}
        </option>
      ))}
    </select>
  );
}

// ───────── Donations ─────────

const STATUS_OPTIONS = [
  ['CAPTURED', 'Captured (successful)'],
  ['PARTIALLY_REFUNDED', 'Partially refunded'],
  ['REFUNDED', 'Refunded'],
  ['AUTHORIZED', 'Authorized (not captured)'],
  ['CREATED', 'Awaiting payment'],
  ['PENDING', 'Pending (no order yet)'],
  ['FAILED', 'Failed'],
] as const;
const METHODS = ['upi', 'card', 'netbanking', 'wallet', 'emi', 'paylater', 'bank_transfer'];

function DonationDetail({ id, isSuper, onChanged, onDelete }: { id: number; isSuper: boolean; onChanged: () => void; onDelete: (r: Row) => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState<'sync' | 'refund' | 'receipt' | null>(null);
  const [refundAmount, setRefundAmount] = useState('');
  const { data: d, refetch } = useQuery({ queryKey: ['donations', 'detail', id], queryFn: () => adminApi.get<Row>(`/donations/${id}/details`) });
  if (!d) return <Shimmer className="h-96" />;

  const captured = ['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(d.paymentStatus);
  const sameMode = d.gatewayMode === d.currentMode;
  const refundable = isSuper && sameMode && ['CAPTURED', 'PARTIALLY_REFUNDED'].includes(d.paymentStatus);
  const remaining = Math.round((d.amount - d.amountRefunded) * 100) / 100;

  const sync = async () => {
    setBusy('sync');
    try {
      const r = await adminApi.post<{ paymentStatus: string }>(`/donations/${id}/sync`);
      toast(r.message ?? 'Synced.');
      await refetch();
      onChanged();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Sync failed.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const refund = async () => {
    const amount = refundAmount.trim() ? Number(refundAmount) : remaining;
    if (!Number.isFinite(amount) || amount <= 0 || amount > remaining) return toast(`Enter an amount up to ${fmtINR(remaining)}.`, 'error');
    const ok = await confirm({
      title: `Refund ${fmtINR(amount)}?`,
      message: `A refund of ${fmtINR(amount)} will be issued through Razorpay to the donor's original payment method. This cannot be undone.`,
      confirmLabel: 'Issue refund',
      danger: true,
    });
    if (!ok) return;
    setBusy('refund');
    try {
      const r = await adminApi.post(`/donations/${id}/refund`, { amount });
      toast(r.message ?? 'Refund requested.');
      setRefundAmount('');
      await refetch();
      onChanged();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Refund failed.', 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-2xl bg-forest p-5 text-white">
        <div>
          <span className="text-3xl font-bold">{fmtINR(d.amount)}</span>
          {d.amountRefunded > 0 && <p className="text-xs text-white/70">Refunded {fmtINR(d.amountRefunded)} · Net {fmtINR(remaining)}</p>}
        </div>
        <span className="inline-flex gap-1">
          <Pill value={d.paymentStatus} />
          <Pill value={d.gatewayMode} />
        </span>
      </div>
      {d.paymentStatus === 'AUTHORIZED' && (
        <p className="rounded-xl bg-champagne/40 px-4 py-3 text-xs text-gold-deep">Authorized payments are not successful donations until Razorpay captures them. The server captures them automatically.</p>
      )}
      <Detail
        rows={[
          ['Donation reference', <code key="r">{d.donationReference}</code>],
          ['Receipt No.', d.receiptNumber],
          ['Purpose', d.purpose],
          ['Cause', d.cause?.title],
          ['Donor', d.donor.fullName],
          ['Email', <a key="e" className="text-forest underline" href={`mailto:${d.donor.email}`}>{d.donor.email}</a>],
          ['Mobile', d.donor.mobile],
          ['Anonymous', d.anonymous ? 'Yes' : 'No'],
          ['Message', d.message],
          ['Gateway', `${d.paymentGateway} (${d.gatewayMode.toLowerCase()} mode)`],
          ['Gateway order ID', d.gatewayOrderId && <code key="o">{d.gatewayOrderId}</code>],
          ['Gateway payment ID', d.gatewayPaymentId && <code key="p">{d.gatewayPaymentId}</code>],
          ['Method', d.paymentMethod],
          ['Failure reason', d.failureReason],
          ['Created', fmtDate(d.createdAt, true)],
          ['Authorized', d.authorizedAt && fmtDate(d.authorizedAt, true)],
          ['Captured', d.capturedAt && fmtDate(d.capturedAt, true)],
          ['Last gateway check', d.lastReconciledAt && fmtDate(d.lastReconciledAt, true)],
          ['Receipt email', d.emailSentAt ? `Sent ${fmtDate(d.emailSentAt, true)}` : captured ? 'Not sent (check SMTP settings)' : '—'],
        ]}
      />

      <div className="flex flex-wrap gap-2">
        {sameMode && d.gatewayOrderId && (
          <Btn variant="outline" loading={busy === 'sync'} onClick={() => void sync()}>
            <RefreshCw className="h-4 w-4" aria-hidden /> Sync with Razorpay
          </Btn>
        )}
        {['CAPTURED', 'PARTIALLY_REFUNDED'].includes(d.paymentStatus) && (
          <Btn
            variant="outline"
            loading={busy === 'receipt'}
            onClick={async () => {
              setBusy('receipt');
              try {
                await adminApi.download(`/donations/${id}/receipt.pdf`);
              } catch {
                toast('Receipt download failed.', 'error');
              } finally {
                setBusy(null);
              }
            }}
          >
            <Download className="h-4 w-4" aria-hidden /> Receipt PDF
          </Btn>
        )}
        {isSuper && d.deletable && (
          <Btn variant="outline" className="text-red-700 hover:border-red-300" onClick={() => onDelete(d)}>
            <Trash2 className="h-4 w-4" aria-hidden /> Delete test record
          </Btn>
        )}
      </div>

      {refundable && (
        <div className="rounded-2xl bg-white p-4 ring-1 ring-forest/5">
          <p className="text-sm font-bold text-forest">Refund through Razorpay</p>
          <p className="mt-1 text-xs text-muted">Leave empty to refund the remaining {fmtINR(remaining)}. The status updates from Razorpay&apos;s response and webhooks.</p>
          <div className="mt-3 flex gap-2">
            <input
              type="number"
              min={1}
              max={remaining}
              step="0.01"
              inputMode="decimal"
              aria-label="Refund amount"
              placeholder={String(remaining)}
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
              className="min-h-11 w-36 rounded-xl border border-forest/15 px-3 text-sm"
            />
            <Btn variant="danger" loading={busy === 'refund'} onClick={() => void refund()}>
              <Undo2 className="h-4 w-4" aria-hidden /> Refund
            </Btn>
          </div>
        </div>
      )}

      <h3 className="pt-2 font-sans text-sm font-bold text-forest">Refunds</h3>
      {d.refunds.length ? (
        <ul className="divide-y divide-forest/5 rounded-2xl bg-white ring-1 ring-forest/5">
          {(d.refunds as Row[]).map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <span className="min-w-0">
                <span className="block font-semibold text-forest">{fmtINR(r.amount)}</span>
                <code className="block truncate text-xs text-muted">{r.gatewayRefundId}</code>
              </span>
              <span className="text-right">
                <Pill value={r.status} />
                <span className="block text-xs text-muted">{fmtDate(r.createdAt, true)}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">No refunds.</p>
      )}

      <h3 className="pt-2 font-sans text-sm font-bold text-forest">Payment audit trail</h3>
      <ol className="space-y-2">
        {(d.auditLogs as Row[]).map((a) => (
          <li key={a.id} className="rounded-xl bg-white px-4 py-2.5 text-xs ring-1 ring-forest/5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-forest">{a.action.replace(/_/g, ' ').toLowerCase()}</span>
              <span className="text-muted">
                {a.source.toLowerCase()} · {fmtDate(a.createdAt, true)}
              </span>
            </div>
            {(a.fromStatus || a.toStatus) && (
              <p className="mt-1 text-muted">
                {(a.fromStatus ?? '—').toLowerCase()} → {(a.toStatus ?? '—').toLowerCase()}
              </p>
            )}
            {a.detail && <p className="mt-1 break-words font-mono text-[11px] text-charcoal/80">{a.detail}</p>}
          </li>
        ))}
      </ol>

      {d.webhookEvents.length > 0 && (
        <>
          <h3 className="pt-2 font-sans text-sm font-bold text-forest">Razorpay webhooks</h3>
          <ul className="divide-y divide-forest/5 rounded-2xl bg-white text-xs ring-1 ring-forest/5">
            {(d.webhookEvents as Row[]).map((w) => (
              <li key={w.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span>
                  <span className="font-semibold text-forest">{w.eventType}</span>
                  <span className="block text-muted">
                    {fmtDate(w.createdAt, true)}
                    {w.attempts > 1 ? ` · ${w.attempts} deliveries` : ''}
                  </span>
                </span>
                <Pill value={w.processingStatus} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export function DonationsPage() {
  const [openId, setOpenId] = useState<number | null>(null);
  const { user } = useAuth();
  const isSuper = user?.role === 'SUPER_ADMIN';
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [bulkBusy, setBulkBusy] = useState(false);
  const { data: purposes } = useQuery({ queryKey: ['settings'], queryFn: () => adminApi.get<Record<string, unknown>>('/settings'), select: (s) => (s.donation_purposes as string[] | undefined) ?? [] });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['donations'] });
    void qc.invalidateQueries({ queryKey: ['donors'] });
    void qc.invalidateQueries({ queryKey: ['dashboard'] });
    void qc.invalidateQueries({ queryKey: ['reports'] });
  };

  const removeOne = async (r: Row) => {
    const ok = await confirm({
      title: 'Delete this test donation?',
      message: `${fmtINR(r.amount)} from ${r.donor.fullName} (${r.donationReference}) will be permanently deleted.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await adminApi.del(`/donations/${r.id}`);
      toast('Donation deleted.');
      setOpenId(null);
      refresh();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Delete failed.', 'error');
    }
  };

  const removeAllTest = async () => {
    const ok = await confirm({
      title: 'Delete all test-mode donations?',
      message: 'Every Razorpay TEST-mode donation (and unused test donors) will be permanently deleted. Live-mode donations are never affected.',
      confirmLabel: 'Delete test donations',
      danger: true,
    });
    if (!ok) return;
    setBulkBusy(true);
    try {
      const res = await adminApi.post<{ count: number }>('/donations/delete-test');
      toast(res.message ?? 'Done.');
      refresh();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Delete failed.', 'error');
    } finally {
      setBulkBusy(false);
    }
  };
  const columns: Column<Row>[] = [
    { key: 'donor', header: 'Donor', mobile: 'title', cell: (r) => <div><p className="font-semibold text-forest">{r.donor.fullName}</p><p className="text-xs text-muted">{r.donor.email}</p></div> },
    { key: 'amount', header: 'Amount', sortKey: 'amount', mobile: 'subtitle', cell: (r) => <span className="font-bold text-forest">{fmtINR(r.amount)}{r.amountRefunded > 0 && <span className="block text-xs font-normal text-muted">−{fmtINR(r.amountRefunded)} refunded</span>}</span> },
    { key: 'purpose', header: 'Purpose', mobile: 'meta', cell: (r) => <span className="line-clamp-1">{r.purpose}</span> },
    { key: 'status', header: 'Status', sortKey: 'paymentStatus', mobile: 'meta', cell: (r) => <span className="inline-flex gap-1"><Pill value={r.paymentStatus} />{r.gatewayMode === 'TEST' && <Pill value="TEST" />}</span> },
    { key: 'method', header: 'Method', mobile: 'hidden', cell: (r) => r.paymentMethod ?? '—' },
    { key: 'date', header: 'Date', sortKey: 'createdAt', mobile: 'meta', cell: (r) => fmtDate(r.capturedAt ?? r.createdAt, true) },
    { key: 'ref', header: 'Reference / payment ID', mobile: 'hidden', cell: (r) => <span><code className="block text-xs">{r.donationReference}</code>{r.gatewayPaymentId && <code className="block text-[11px] text-muted">{r.gatewayPaymentId}</code>}</span> },
  ];
  return (
    <>
      <PageHeader
        title="Donations"
        description="Every donation attempt. Statuses come only from Razorpay (verified checkout, signed webhooks or a gateway sync) and cannot be edited by hand. Live-mode records are kept as financial records."
        actions={
          isSuper && (
            <Btn variant="outline" loading={bulkBusy} onClick={() => void removeAllTest()} className="text-red-700 hover:border-red-300">
              <Trash2 className="h-4 w-4" aria-hidden /> Delete all test donations
            </Btn>
          )
        }
      />
      <DataTable<Row>
        queryKey="donations"
        endpoint="/donations"
        columns={columns}
        dateRange
        searchPlaceholder="Search donor, reference, order or payment ID…"
        defaultSort={{ sort: 'createdAt', order: 'desc' }}
        filters={[
          { key: 'paymentStatus', label: 'Status', options: STATUS_OPTIONS.map(([value, label]) => ({ value, label })) },
          { key: 'paymentMethod', label: 'Method', options: METHODS.map((m) => ({ value: m, label: m.replace('_', ' ') })) },
          { key: 'gatewayMode', label: 'Mode', options: [{ value: 'LIVE', label: 'Live' }, { value: 'TEST', label: 'Test' }] },
          { key: 'purpose', label: 'Purpose', options: (purposes ?? []).map((p) => ({ value: p, label: p })) },
        ]}
        toolbar={(p) => <ExportButton endpoint="/donations" params={p} />}
        onRowClick={(r) => setOpenId(r.id)}
        rowActions={(r) => (
          <>
            <button className={iconBtn} onClick={() => setOpenId(r.id)} aria-label={`View donation ${r.donationReference}`}>
              <Eye className="h-4 w-4" />
            </button>
            {isSuper && r.deletable && (
              <button className={`${iconBtn} text-red-600 hover:bg-red-50`} onClick={() => void removeOne(r)} aria-label={`Delete donation ${r.donationReference}`}>
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </>
        )}
        emptyTitle="No donations yet"
      />
      <Drawer open={openId !== null} onClose={() => setOpenId(null)} title="Donation details">
        {openId !== null && <DonationDetail key={openId} id={openId} isSuper={isSuper} onChanged={refresh} onDelete={(r) => void removeOne(r)} />}
      </Drawer>
    </>
  );
}

// ───────── Donors ─────────

export function DonorsPage() {
  const [openId, setOpenId] = useState<number | null>(null);
  const { data, isLoading } = useQuery({
    queryKey: ['donors', 'summary', openId],
    queryFn: () => adminApi.get<Row>(`/donors/${openId}/summary`),
    enabled: openId !== null,
  });
  const columns: Column<Row>[] = [
    { key: 'name', header: 'Name', sortKey: 'fullName', mobile: 'title', cell: (r) => <span className="font-semibold text-forest">{r.fullName}</span> },
    { key: 'email', header: 'Email', sortKey: 'email', mobile: 'subtitle', cell: (r) => r.email },
    { key: 'mobile', header: 'Mobile', mobile: 'meta', cell: (r) => r.mobile },
    { key: 'count', header: 'Successful gifts', mobile: 'meta', cell: (r) => r._count?.donations ?? 0 },
    { key: 'since', header: 'First seen', sortKey: 'createdAt', mobile: 'meta', cell: (r) => fmtDate(r.createdAt) },
  ];
  return (
    <>
      <PageHeader title="Donors" description="People who have started or completed a donation." />
      <DataTable<Row> queryKey="donors" endpoint="/donors" columns={columns} searchPlaceholder="Search name, email, mobile…" onRowClick={(r) => setOpenId(r.id)} emptyTitle="No donors yet" />
      <Drawer open={openId !== null} onClose={() => setOpenId(null)} title="Donor profile" description={data?.email}>
        {isLoading || !data ? (
          <Shimmer className="h-64" />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-forest p-4 text-white">
                <p className="text-xs text-white/70">Total given</p>
                <p className="text-2xl font-bold">{fmtINR(data.totalGiven)}</p>
              </div>
              <div className="rounded-2xl bg-white p-4 ring-1 ring-forest/5">
                <p className="text-xs text-muted">Successful donations</p>
                <p className="text-2xl font-bold text-forest">{data.successfulDonations}</p>
              </div>
            </div>
            <Detail rows={[['Name', data.fullName], ['Email', data.email], ['Mobile', data.mobile], ['First seen', fmtDate(data.createdAt, true)]]} />
            <h3 className="pt-2 font-sans text-sm font-bold text-forest">Donation history</h3>
            <ul className="divide-y divide-forest/5 rounded-2xl bg-white ring-1 ring-forest/5">
              {(data.donations as Row[]).map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="min-w-0">
                    <span className="block font-semibold text-forest">{fmtINR(d.amount)}</span>
                    <span className="block truncate text-xs text-muted">
                      {d.purpose} · {fmtDate(d.createdAt)}
                    </span>
                  </span>
                  <span className="inline-flex gap-1"><Pill value={d.paymentStatus} />{d.gatewayMode === 'TEST' && <Pill value="TEST" />}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Drawer>
    </>
  );
}

// ───────── Volunteers ─────────

const VOL_STATUS = ['RECEIVED', 'CONTACTED', 'ACCEPTED', 'DECLINED'];

export function VolunteersPage() {
  const [open, setOpen] = useState<Row | null>(null);
  const { setStatus, remove } = useSubmissionActions('volunteers', '/volunteers');
  const columns: Column<Row>[] = [
    { key: 'name', header: 'Name', sortKey: 'fullName', mobile: 'title', cell: (r) => <div><p className="font-semibold text-forest">{r.fullName}</p><p className="text-xs text-muted">{r.email}</p></div> },
    { key: 'city', header: 'City', sortKey: 'city', mobile: 'subtitle', cell: (r) => r.city },
    { key: 'interests', header: 'Interests', mobile: 'meta', cell: (r) => <span className="line-clamp-1">{r.interests.join(', ')}</span> },
    { key: 'status', header: 'Status', sortKey: 'status', mobile: 'meta', cell: (r) => <StatusSelect label={`Status for ${r.fullName}`} value={r.status} options={VOL_STATUS} onChange={(v) => void setStatus(r.id, v)} /> },
    { key: 'date', header: 'Applied', sortKey: 'createdAt', mobile: 'meta', cell: (r) => fmtDate(r.createdAt) },
  ];
  return (
    <>
      <PageHeader title="Volunteers" description="Volunteer applications from the website." />
      <DataTable<Row>
        queryKey="volunteers"
        endpoint="/volunteers"
        columns={columns}
        dateRange
        searchPlaceholder="Search name, email, city, reference…"
        filters={[{ key: 'status', label: 'Status', options: VOL_STATUS.map((v) => ({ value: v, label: v.toLowerCase() })) }]}
        toolbar={(p) => <ExportButton endpoint="/volunteers" params={p} />}
        onRowClick={setOpen}
        rowActions={(r) => (
          <>
            <button className={iconBtn} onClick={() => setOpen(r)} aria-label={`View ${r.fullName}`}>
              <Eye className="h-4 w-4" />
            </button>
            <button className={`${iconBtn} text-red-600 hover:bg-red-50`} onClick={() => void remove(r.id, r.fullName)} aria-label={`Delete ${r.fullName}`}>
              <Trash2 className="h-4 w-4" />
            </button>
          </>
        )}
        emptyTitle="No volunteer applications yet"
      />
      <Drawer open={!!open} onClose={() => setOpen(null)} title={open?.fullName ?? ''} description={open?.referenceId}>
        {open && (
          <Detail
            rows={[
              ['Status', <Pill key="s" value={open.status} />],
              ['Email', <a key="e" className="text-forest underline" href={`mailto:${open.email}`}>{open.email}</a>],
              ['Phone', <a key="p" className="text-forest underline" href={`tel:${open.phone}`}>{open.phone}</a>],
              ['Date of birth', fmtDate(open.dateOfBirth)],
              ['Gender', open.gender],
              ['Address', `${open.address}, ${open.city}`],
              ['Occupation', open.occupation],
              ['Skills', open.skills.join(', ')],
              ['Interests', open.interests.join(', ')],
              ['Availability', open.availability],
              ['Message', open.message],
              ['Consent', fmtDate(open.consentAt, true)],
              ['Applied', fmtDate(open.createdAt, true)],
            ]}
          />
        )}
      </Drawer>
    </>
  );
}

// ───────── Enquiries ─────────

const ENQ_STATUS = ['NEW', 'IN_PROGRESS', 'RESOLVED'];

export function EnquiriesPage() {
  const [open, setOpen] = useState<Row | null>(null);
  const { setStatus, remove } = useSubmissionActions('enquiries', '/enquiries');
  const columns: Column<Row>[] = [
    { key: 'subject', header: 'Subject', mobile: 'title', cell: (r) => <span className="line-clamp-1 font-semibold text-forest">{r.subject}</span> },
    { key: 'from', header: 'From', sortKey: 'fullName', mobile: 'subtitle', cell: (r) => <div><p>{r.fullName}</p><p className="text-xs text-muted">{r.email}</p></div> },
    { key: 'status', header: 'Status', sortKey: 'status', mobile: 'meta', cell: (r) => <StatusSelect label={`Status for ${r.subject}`} value={r.status} options={ENQ_STATUS} onChange={(v) => void setStatus(r.id, v)} /> },
    { key: 'date', header: 'Received', sortKey: 'createdAt', mobile: 'meta', cell: (r) => fmtDate(r.createdAt, true) },
  ];
  return (
    <>
      <PageHeader title="Contact Enquiries" description="Messages sent through the contact form." />
      <DataTable<Row>
        queryKey="enquiries"
        endpoint="/enquiries"
        columns={columns}
        searchPlaceholder="Search name, email, subject…"
        filters={[{ key: 'status', label: 'Status', options: ENQ_STATUS.map((v) => ({ value: v, label: v.replace('_', ' ').toLowerCase() })) }]}
        onRowClick={setOpen}
        rowActions={(r) => (
          <>
            <button className={iconBtn} onClick={() => setOpen(r)} aria-label={`Read ${r.subject}`}>
              <Eye className="h-4 w-4" />
            </button>
            <button className={`${iconBtn} text-red-600 hover:bg-red-50`} onClick={() => void remove(r.id, `“${r.subject}”`)} aria-label={`Delete ${r.subject}`}>
              <Trash2 className="h-4 w-4" />
            </button>
          </>
        )}
        emptyTitle="No enquiries yet"
      />
      <Drawer open={!!open} onClose={() => setOpen(null)} title={open?.subject ?? ''} description={open?.referenceId}>
        {open && (
          <div className="space-y-4">
            <Detail
              rows={[
                ['From', open.fullName],
                ['Email', <a key="e" className="text-forest underline" href={`mailto:${open.email}?subject=${encodeURIComponent(`Re: ${open.subject}`)}`}>{open.email}</a>],
                ['Phone', open.phone],
                ['Received', fmtDate(open.createdAt, true)],
                ['Status', <Pill key="s" value={open.status} />],
              ]}
            />
            <div className="whitespace-pre-wrap rounded-2xl bg-white p-5 text-sm leading-relaxed ring-1 ring-forest/5">{open.message}</div>
            <div className="flex flex-wrap gap-2">
              <a href={`mailto:${open.email}?subject=${encodeURIComponent(`Re: ${open.subject}`)}`} className="inline-flex min-h-11 items-center rounded-xl bg-forest px-4 text-sm font-semibold text-white">
                Reply by email
              </a>
              {open.status !== 'RESOLVED' && (
                <Btn variant="outline" onClick={() => { void setStatus(open.id, 'RESOLVED'); setOpen({ ...open, status: 'RESOLVED' }); }}>
                  Mark resolved
                </Btn>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </>
  );
}

// ───────── Newsletter ─────────

export function NewsletterPage() {
  const { setStatus, remove } = useSubmissionActions('newsletter', '/newsletter');
  const columns: Column<Row>[] = [
    { key: 'email', header: 'Email', sortKey: 'email', mobile: 'title', cell: (r) => <span className="font-semibold text-forest">{r.email}</span> },
    { key: 'status', header: 'Status', sortKey: 'status', mobile: 'meta', cell: (r) => <StatusSelect label={`Status for ${r.email}`} value={r.status} options={['SUBSCRIBED', 'UNSUBSCRIBED']} onChange={(v) => void setStatus(r.id, v)} /> },
    { key: 'source', header: 'Source', mobile: 'meta', cell: (r) => r.source ?? '—' },
    { key: 'date', header: 'Subscribed', sortKey: 'subscribedAt', mobile: 'subtitle', cell: (r) => fmtDate(r.subscribedAt) },
  ];
  return (
    <>
      <PageHeader title="Newsletter" description="Subscribers to the email newsletter." />
      <DataTable<Row>
        queryKey="newsletter"
        endpoint="/newsletter"
        columns={columns}
        searchPlaceholder="Search email…"
        defaultSort={{ sort: 'subscribedAt', order: 'desc' }}
        filters={[{ key: 'status', label: 'Status', options: [{ value: 'SUBSCRIBED', label: 'subscribed' }, { value: 'UNSUBSCRIBED', label: 'unsubscribed' }] }]}
        toolbar={(p) => <ExportButton endpoint="/newsletter" params={p} />}
        rowActions={(r) => (
          <button className={`${iconBtn} text-red-600 hover:bg-red-50`} onClick={() => void remove(r.id, r.email)} aria-label={`Delete ${r.email}`}>
            <Trash2 className="h-4 w-4" />
          </button>
        )}
        emptyTitle="No subscribers yet"
      />
    </>
  );
}

// ───────── Event registrations (drawer used from the Events page) ─────────

export function EventRegistrations({ eventId, title, onClose }: { eventId: number | null; title: string; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { data, isLoading } = useQuery({
    queryKey: ['events', 'registrations', eventId],
    queryFn: () => adminApi.get<Row[]>(`/events/${eventId}/registrations`),
    enabled: eventId !== null,
  });
  const update = async (id: number, status: string) => {
    try {
      await adminApi.put(`/registrations/${id}`, { status });
      toast('Registration updated.');
      void qc.invalidateQueries({ queryKey: ['events'] });
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Update failed.', 'error');
    }
  };
  return (
    <Drawer open={eventId !== null} onClose={onClose} title="Registrations" description={title}>
      <div className="mb-4 flex justify-end">
        <Btn variant="outline" onClick={() => void adminApi.download(`/events/${eventId}/registrations`, { format: 'csv' })}>
          <Download className="h-4 w-4" aria-hidden /> Export CSV
        </Btn>
      </div>
      {isLoading ? (
        <Shimmer className="h-48" />
      ) : !data?.length ? (
        <p className="py-10 text-center text-sm text-muted">No registrations yet.</p>
      ) : (
        <ul className="divide-y divide-forest/5 rounded-2xl bg-white ring-1 ring-forest/5">
          {data.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="font-semibold text-forest">
                  {r.fullName} <span className="text-xs font-normal text-muted">× {r.attendees}</span>
                </p>
                <p className="truncate text-xs text-muted">
                  {r.email} · {r.phone}
                </p>
              </div>
              <StatusSelect label={`Status for ${r.fullName}`} value={r.status} options={['CONFIRMED', 'WAITLISTED', 'CANCELLED']} onChange={(v) => void update(r.id, v)} />
            </li>
          ))}
        </ul>
      )}
    </Drawer>
  );
}
