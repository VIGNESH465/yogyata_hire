import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCheck,
  CheckCircle2,
  Download,
  Mail,
  MailOpen,
  Play,
  XCircle,
} from 'lucide-react';
import { applicationService } from '../../services/applicationService';
import { notificationService } from '../../services/notificationService';
import { offerService } from '../../services/offerService';
import type {
  ApplicationResponse,
  NotificationResponse,
  OfferResponse,
} from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { OfferCountdownTimer } from '../../components/common/OfferCountdownTimer';
import { formatDate, formatDateTime } from '../../utils/format';
import { downloadOfferPdf } from '../../utils/offerPdf';

interface CandidateMessage {
  id: string;
  sender: string;
  subject: string;
  body: string;
  timestamp: string;
  unread: boolean;
  offer?: OfferResponse;
  application?: ApplicationResponse;
  notificationId?: string;
}

export function CandidateInboxPage() {
  const { showToast } = useToast();
  const [offers, setOffers] = useState<OfferResponse[]>([]);
  const [apps, setApps] = useState<ApplicationResponse[]>([]);
  const [notifications, setNotifications] = useState<NotificationResponse[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [offRes, appRes, notifRes] = await Promise.all([
        offerService.listMyOffers({ page_size: 50 }),
        applicationService.listMyApplications({ page_size: 50 }),
        notificationService.list({ page_size: 50 }),
      ]);
      setOffers(offRes.items);
      setApps(appRes.items);
      setNotifications(notifRes.items);
    } catch (err) {
      setError((err as Error).message || 'Could not load inbox.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const messages = useMemo<CandidateMessage[]>(() => {
    const items: CandidateMessage[] = [];

    offers.forEach((o) => {
      items.push({
        id: `offer-${o.id}`,
        sender: o.company_name ?? 'Employer HR',
        subject: `Offer Letter — ${o.job_title}`,
        body:
          o.terms ||
          `Congratulations! You received an offer for ${o.job_title} (${o.compensation_currency} ${o.compensation_amount.toLocaleString()} ${o.compensation_period}, starting ${formatDate(o.start_date)}).`,
        timestamp: o.sent_at ?? o.created_at,
        unread: o.status === 'sent',
        offer: o,
      });
    });

    apps
      .filter((a) => !['withdrawn', 'rejected', 'selected'].includes(a.status))
      .forEach((a) => {
        items.push({
          id: `app-${a.id}`,
          sender: a.company_name ?? 'Employer',
          subject: `Application Received — ${a.job_title ?? 'Role'}`,
          body: `You have successfully applied for ${a.job_title ?? 'this position'} at ${a.company_name ?? 'the company'}. Click "Start Interview Now" below to begin or continue your interview process.`,
          timestamp: a.applied_at,
          unread: false,
          application: a,
        });
      });

    notifications.forEach((n) => {
      items.push({
        id: `notif-${n.id}`,
        sender: 'Yogyata HR',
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
  }, [offers, apps, notifications]);

  const selected = messages.find((m) => m.id === selectedId) ?? messages[0] ?? null;
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleOpen = async (msg: CandidateMessage) => {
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

  const handleOfferRespond = async (offer: OfferResponse, action: 'accept' | 'decline') => {
    setBusyId(offer.id);
    try {
      if (action === 'accept') {
        await offerService.acceptOffer(offer.id);
        showToast('Offer accepted!', 'success', 'Onboarding record created.');
      } else {
        await offerService.declineOffer(offer.id);
        showToast('Offer declined', 'info');
      }
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setBusyId(null);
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
        subtitle="Your offer letters, application confirmations, and interview updates."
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
            Offer letters, application updates, and interview links will arrive here.
          </p>
        </div>
      ) : (
        <div className="yg-card grid min-h-[460px] overflow-hidden md:grid-cols-12">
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
                  {selected.offer && (
                    <div className="flex flex-wrap items-center gap-2">
                      {selected.offer.status === 'sent' && (
                        <OfferCountdownTimer expiresAt={selected.offer.expires_at} onExpire={load} />
                      )}
                      <StatusBadge status={selected.offer.status} />
                    </div>
                  )}
                </div>

                {selected.offer && (
                  <p className="rounded-xl bg-brand-50/70 px-3.5 py-2 text-xs font-semibold text-brand-900">
                    {selected.offer.compensation_currency} {selected.offer.compensation_amount.toLocaleString()} ({selected.offer.compensation_period}) · Start {formatDate(selected.offer.start_date)}
                  </p>
                )}

                <p className="whitespace-pre-line text-sm leading-relaxed text-brand-900/85">
                  {selected.body}
                </p>

                {selected.offer && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        void downloadOfferPdf({
                          id: selected.offer!.id,
                          applicationId: selected.offer!.application_id,
                          candidateName: selected.offer!.candidate_name ?? 'Candidate',
                          jobId: selected.offer!.job_id,
                          jobTitle: selected.offer!.job_title,
                          company: selected.offer!.company_name ?? 'Employer',
                          compensation: `${selected.offer!.compensation_currency} ${selected.offer!.compensation_amount.toLocaleString()} (${selected.offer!.compensation_period})`,
                          joiningDate: selected.offer!.start_date,
                          expiresAt: selected.offer!.expires_at,
                          sentAt: selected.offer!.sent_at ?? selected.offer!.created_at,
                          workMode: selected.offer!.work_location ?? selected.offer!.employment_type.replace('_', ' '),
                          status:
                            selected.offer!.status === 'accepted'
                              ? 'Accepted'
                              : selected.offer!.status === 'declined'
                                ? 'Declined'
                                : selected.offer!.status === 'withdrawn'
                                  ? 'Withdrawn'
                                  : selected.offer!.status === 'expired'
                                    ? 'Expired'
                                    : 'Pending',
                          notes: selected.offer!.terms ?? '',
                          statusHistory: [],
                        })
                      }
                      className="btn-secondary py-2 text-xs"
                    >
                      <Download className="h-4 w-4" />
                      Download Offer PDF
                    </button>
                    {selected.offer.status === 'sent' && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === selected.offer.id}
                          onClick={() => void handleOfferRespond(selected.offer!, 'accept')}
                          className="btn py-2 text-xs"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Accept Offer
                        </button>
                        <button
                          type="button"
                          disabled={busyId === selected.offer.id}
                          onClick={() => void handleOfferRespond(selected.offer!, 'decline')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <XCircle className="h-4 w-4" />
                          Decline
                        </button>
                      </>
                    )}
                  </div>
                )}

                {selected.application && (
                  <div className="pt-2">
                    <Link to={`/candidate/applications/${selected.application.id}`} className="btn py-2 text-xs">
                      <Play className="h-4 w-4" />
                      Start Interview Now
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
