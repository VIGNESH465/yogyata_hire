import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCheck, CheckCircle2, Mail, MailOpen, XCircle } from 'lucide-react';
import { notificationService } from '../../services/notificationService';
import { offerService } from '../../services/offerService';
import type { NotificationResponse, OfferResponse } from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDateTime } from '../../utils/format';

interface InboxMessage {
  id: string;
  sender: string;
  subject: string;
  body: string;
  timestamp: string;
  unread: boolean;
  offer?: OfferResponse;
  notificationId?: string;
}

export function RecruiterInboxPage() {
  const { showToast } = useToast();
  const [offers, setOffers] = useState<OfferResponse[]>([]);
  const [notifications, setNotifications] = useState<NotificationResponse[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [oRes, nRes] = await Promise.all([
        offerService.listRecruiter({ page_size: 50 }),
        notificationService.list({ page_size: 50 }),
      ]);
      setOffers(oRes.items);
      setNotifications(nRes.items);
    } catch (err) {
      setError((err as Error).message || 'Could not load inbox.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const messages = useMemo<InboxMessage[]>(() => {
    const items: InboxMessage[] = [];

    offers
      .filter((o) => o.status === 'accepted' || o.status === 'declined')
      .forEach((o) => {
        const accepted = o.status === 'accepted';
        const candidateName = o.candidate_name ?? 'Candidate';
        items.push({
          id: `offer-${o.id}`,
          sender: candidateName,
          subject: accepted
            ? `Offer Accepted — ${o.job_title}`
            : `Offer Declined — ${o.job_title}`,
          body: accepted
            ? `${candidateName} has accepted your offer letter for the ${o.job_title} position. An onboarding record has been created automatically.` +
              (o.candidate_note ? `\n\nCandidate note:\n"${o.candidate_note}"` : '')
            : `${candidateName} has declined your offer letter for the ${o.job_title} position.` +
              (o.candidate_note ? `\n\nCandidate note:\n"${o.candidate_note}"` : ''),
          timestamp: o.responded_at ?? o.updated_at,
          unread: false,
          offer: o,
        });
      });

    notifications.forEach((n) => {
      items.push({
        id: `notif-${n.id}`,
        sender: 'Yogyata HR System',
        subject: n.title,
        body: n.message,
        timestamp: n.created_at,
        unread: !n.is_read,
        notificationId: n.id,
      });
    });

    return items.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );
  }, [offers, notifications]);

  const selected = messages.find((m) => m.id === selectedId) ?? messages[0] ?? null;
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleOpen = async (msg: InboxMessage) => {
    setSelectedId(msg.id);
    if (msg.unread && msg.notificationId) {
      try {
        await notificationService.markRead(msg.notificationId);
        setNotifications((prev) =>
          prev.map((n) => (n.id === msg.notificationId ? { ...n, is_read: true } : n)),
        );
      } catch {
        // Non-blocking
      }
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      showToast('All messages marked read', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  if (loading) return <LoadingState label="Loading inbox..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inbox"
        subtitle="Your received messages and candidate offer responses."
        actions={
          unreadCount > 0 ? (
            <button type="button" onClick={() => void handleMarkAllRead()} className="btn-secondary py-1.5 text-xs">
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
          ) : undefined
        }
      />

      {messages.length === 0 ? (
        <div className="yg-card flex flex-col items-center justify-center p-12 text-center">
          <Mail className="h-10 w-10 text-brand-300" />
          <p className="mt-3 font-semibold text-brand-900">No messages yet</p>
          <p className="mt-1 text-xs text-brand-900/60">
            Offer accept/decline responses and applicant updates will arrive here like email.
          </p>
        </div>
      ) : (
        <div className="yg-card grid min-h-[440px] overflow-hidden md:grid-cols-12">
          {/* Message List */}
          <div className="divide-y divide-brand-100 border-b border-brand-100 md:col-span-5 md:border-b-0 md:border-r">
            {messages.map((msg) => {
              const active = selected?.id === msg.id;
              return (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => void handleOpen(msg)}
                  className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition ${
                    active ? 'bg-brand-50' : msg.unread ? 'bg-sky-50/40 hover:bg-brand-50/40' : 'hover:bg-slate-50'
                  }`}
                >
                  {msg.unread ? (
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                  ) : (
                    <MailOpen className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`truncate text-xs ${msg.unread ? 'font-extrabold text-brand-900' : 'font-semibold text-brand-900/80'}`}>
                        {msg.sender}
                      </span>
                      <span className="shrink-0 text-[10px] text-slate-500">
                        {formatDateTime(msg.timestamp)}
                      </span>
                    </div>
                    <p className={`mt-0.5 truncate text-xs ${msg.unread ? 'font-bold text-brand-900' : 'text-brand-900/75'}`}>
                      {msg.subject}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      {msg.body}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Reading Pane */}
          <div className="p-6 md:col-span-7">
            {selected ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-brand-100 pb-4">
                  <div>
                    <h2 className="font-display text-lg font-extrabold text-brand-900">
                      {selected.subject}
                    </h2>
                    <p className="mt-1 text-xs text-brand-900/65">
                      From: <strong className="text-brand-900">{selected.sender}</strong> · {formatDateTime(selected.timestamp)}
                    </p>
                  </div>
                  {selected.offer && <StatusBadge status={selected.offer.status} />}
                </div>

                <div className="flex items-start gap-3">
                  {selected.offer?.status === 'accepted' && (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  )}
                  {selected.offer?.status === 'declined' && (
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                  )}
                  <p className="whitespace-pre-line text-sm leading-relaxed text-brand-900/85">
                    {selected.body}
                  </p>
                </div>

                {selected.offer && (
                  <div className="pt-3">
                    <Link to={`/recruiter/candidates/${selected.offer.application_id}`} className="btn py-2 text-xs">
                      View Candidate Profile &amp; Report
                    </Link>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-500">Select a message to read.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
