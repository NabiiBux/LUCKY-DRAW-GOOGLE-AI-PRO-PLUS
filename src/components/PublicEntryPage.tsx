import React, { useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Phone,
  ShieldCheck,
  Ticket,
  Trophy,
} from 'lucide-react';
import { db, generateTicketCode, hashEmailToId, maskEmail } from '../lib/firebase';
import {
  CampaignConfig,
  EMAIL_REGEX,
  ENTRY_LIMITS,
  GNB_MENTOR_LINKS,
} from '../types/luckyDraw';

interface PublicEntryPageProps {
  config: CampaignConfig;
  onNavigateAdmin: () => void;
  onOpenContact: () => void;
}

interface SubmittedReceipt {
  firstName: string;
  lastName: string;
  email: string;
  ticketCode: string;
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const PublicEntryPage: React.FC<PublicEntryPageProps> = ({
  config,
  onNavigateAdmin,
  onOpenContact,
}) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [showEmailInput, setShowEmailInput] = useState(false);
  const [showReceiptEmail, setShowReceiptEmail] = useState(false);

  const [confirmedYouTubeSubscribe, setConfirmedYouTubeSubscribe] = useState(false);
  const [confirmedVideoShare, setConfirmedVideoShare] = useState(false);
  const [confirmedFacebookLikeShare, setConfirmedFacebookLikeShare] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SubmittedReceipt | null>(null);
  const [copiedTicket, setCopiedTicket] = useState(false);
  const [bannerImgError, setBannerImgError] = useState(false);

  const allConditionsChecked =
    confirmedYouTubeSubscribe &&
    confirmedVideoShare &&
    confirmedFacebookLikeShare &&
    agreedTerms;

  const trimmedFirst = firstName.trim();
  const trimmedLast = lastName.trim();
  const trimmedEmail = email.trim().toLowerCase();

  const isFormValid =
    trimmedFirst.length >= ENTRY_LIMITS.firstNameMin &&
    trimmedFirst.length <= ENTRY_LIMITS.firstNameMax &&
    trimmedLast.length >= ENTRY_LIMITS.lastNameMin &&
    trimmedLast.length <= ENTRY_LIMITS.lastNameMax &&
    trimmedEmail.length >= ENTRY_LIMITS.emailMin &&
    trimmedEmail.length <= ENTRY_LIMITS.emailMax &&
    EMAIL_REGEX.test(trimmedEmail);

  const canSubmit = config.registrationOpen && allConditionsChecked && isFormValid && !submitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!config.registrationOpen) {
      setErrorMessage('This Lucky Draw is currently paused.');
      return;
    }

    if (!allConditionsChecked) {
      setErrorMessage('Please tick all 4 boxes in Step 1 before joining.');
      return;
    }

    if (!trimmedFirst || !trimmedLast) {
      setErrorMessage('Please enter your First Name and Last Name.');
      return;
    }

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid Email address.');
      return;
    }

    setSubmitting(true);
    try {
      const entryId = await hashEmailToId(trimmedEmail);
      const ticketCode = generateTicketCode();

      await setDoc(doc(db, 'entries', entryId), {
        firstName: trimmedFirst,
        lastName: trimmedLast,
        email: trimmedEmail,
        ticketCode,
        agreedTerms: true,
        confirmedYouTubeSubscribe: true,
        confirmedVideoShare: true,
        confirmedFacebookLikeShare: true,
        isWinner: false,
        createdAt: serverTimestamp(),
      });

      setReceipt({
        firstName: trimmedFirst,
        lastName: trimmedLast,
        email: trimmedEmail,
        ticketCode,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message.toLowerCase() : '';
      if (msg.includes('permission') || msg.includes('insufficient')) {
        setErrorMessage('This email is already registered in the Lucky Draw.');
      } else {
        setErrorMessage('Something went wrong. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyTicket = async () => {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.ticketCode);
      setCopiedTicket(true);
      window.setTimeout(() => setCopiedTicket(false), 2000);
    } catch {
      // clipboard blocked
    }
  };

  const youtubeChannelHref = isSafeHttpUrl(config.youtubeChannelUrl)
    ? config.youtubeChannelUrl
    : GNB_MENTOR_LINKS.youtube;
  const youtubeVideoHref = isSafeHttpUrl(config.youtubeVideoUrl)
    ? config.youtubeVideoUrl
    : GNB_MENTOR_LINKS.youtubeVideos;
  const facebookHref = isSafeHttpUrl(config.facebookPageUrl)
    ? config.facebookPageUrl
    : GNB_MENTOR_LINKS.facebook;

  const completedSteps = [
    confirmedYouTubeSubscribe,
    confirmedVideoShare,
    confirmedFacebookLikeShare,
    agreedTerms,
  ].filter(Boolean).length;

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col bg-[#E8EEF5] text-slate-900">
      <main className="flex-1 w-full max-w-[1000px] mx-auto px-5 py-8 md:py-10 space-y-6">
        {/* Vibrant Royal Navy + Gold VIP Banner */}
        <section className="relative rounded-2xl overflow-hidden border border-slate-800 bg-[#0F172A] text-white shadow-md">
          {!bannerImgError ? (
            <img
              src="/src/assets/images/gnb_vip_hero_emblem_1797088256603.jpg"
              alt="GNB Mentor Lucky Draw VIP Banner"
              referrerPolicy="no-referrer"
              onError={() => setBannerImgError(true)}
              className="absolute inset-0 w-full h-full object-cover object-center opacity-45"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#1E3A8A]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0F172A]/95 via-[#0F172A]/85 to-[#1E3A8A]/70" />

          <div className="relative z-10 px-6 py-8 md:px-10 md:py-9 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-xl">
              <p className="text-xs font-semibold text-amber-400 tracking-wide mb-2 flex items-center gap-1.5">
                <Trophy className="w-4 h-4" />
                Weekly {config.prizeName} Giveaway
              </p>
              <h1
                className="font-bold tracking-tight text-white mb-2"
                style={{
                  fontSize: 'clamp(1.75rem, 3.2vw, 2.5rem)',
                  lineHeight: 1.15,
                  textWrap: 'balance',
                }}
              >
                {config.campaignTitle}
              </h1>
              <p className="text-sm md:text-base text-slate-200 leading-relaxed">
                Lucky Draw runs every week! Complete the 3 quick steps below and enter your name
                &amp; email to win a {config.prizeName}.
              </p>
            </div>

            <div className="shrink-0 bg-white/10 backdrop-blur-xs border border-amber-400/40 rounded-xl px-5 py-4 text-left md:text-right">
              <p className="text-xs text-amber-300 font-medium">Weekly Draw</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-white mt-0.5">
                {config.defaultWinnerCount} Winners
              </p>
              <p className="text-xs text-slate-300 mt-0.5">
                {config.registrationOpen ? 'Every Week · Open Now' : 'Entries Paused'}
              </p>
            </div>
          </div>
        </section>

        {/* Main 2-Column Interactive Card */}
        <section
          id="entry-form"
          className="bg-white border border-slate-200 rounded-2xl shadow-md overflow-hidden"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            {/* Step 1: Simple Tasks & Rules */}
            <div className="lg:col-span-6 flex flex-col justify-between bg-[#F3F6FB]">
              <div>
                <div className="px-6 py-4 bg-[#1E293B] text-white flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-bold">Step 1: Complete Rules</h2>
                    <p className="text-xs text-slate-300">
                      Tick all 4 boxes to unlock submit
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold tabular-nums text-amber-400 shrink-0">
                    {completedSteps}/4 Done
                  </span>
                </div>

                <div className="p-6 space-y-3">
                  {/* Task 1 */}
                  <div
                    className={`p-3.5 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                      confirmedYouTubeSubscribe
                        ? 'bg-emerald-50 border-emerald-400'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <label className="flex items-start gap-3 cursor-pointer flex-1 select-none">
                      <input
                        type="checkbox"
                        checked={confirmedYouTubeSubscribe}
                        onChange={(e) => setConfirmedYouTubeSubscribe(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-emerald-600 cursor-pointer shrink-0"
                      />
                      <span className="text-sm text-slate-800 leading-snug">
                        <span className="font-bold block text-slate-900">
                          1. Subscribe YouTube Channel
                        </span>
                        <span className="text-xs text-slate-600 block mt-0.5">
                          Subscribe to @gnbmentor. on YouTube
                        </span>
                      </span>
                    </label>
                    <a
                      href={youtubeChannelHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                    >
                      YouTube
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  {/* Task 2 */}
                  <div
                    className={`p-3.5 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                      confirmedVideoShare
                        ? 'bg-emerald-50 border-emerald-400'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <label className="flex items-start gap-3 cursor-pointer flex-1 select-none">
                      <input
                        type="checkbox"
                        checked={confirmedVideoShare}
                        onChange={(e) => setConfirmedVideoShare(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-emerald-600 cursor-pointer shrink-0"
                      />
                      <span className="text-sm text-slate-800 leading-snug">
                        <span className="font-bold block text-slate-900">
                          2. Share Any Video
                        </span>
                        <span className="text-xs text-slate-600 block mt-0.5">
                          Share any GNB Mentor video with friends
                        </span>
                      </span>
                    </label>
                    <a
                      href={youtubeVideoHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#1E293B] hover:bg-[#0F172A] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                    >
                      Videos
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  {/* Task 3 */}
                  <div
                    className={`p-3.5 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                      confirmedFacebookLikeShare
                        ? 'bg-emerald-50 border-emerald-400'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <label className="flex items-start gap-3 cursor-pointer flex-1 select-none">
                      <input
                        type="checkbox"
                        checked={confirmedFacebookLikeShare}
                        onChange={(e) => setConfirmedFacebookLikeShare(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-emerald-600 cursor-pointer shrink-0"
                      />
                      <span className="text-sm text-slate-800 leading-snug">
                        <span className="font-bold block text-slate-900">
                          3. Like Facebook &amp; Video
                        </span>
                        <span className="text-xs text-slate-600 block mt-0.5">
                          Like our Facebook page &amp; like/share a video
                        </span>
                      </span>
                    </label>
                    <a
                      href={facebookHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                    >
                      Facebook
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>

              {/* Master Agreement Checkbox */}
              <div className="mx-6 mb-6 p-4 rounded-xl border border-amber-300 bg-amber-50">
                <label className="flex items-start gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={agreedTerms}
                    onChange={(e) => setAgreedTerms(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-amber-400 accent-emerald-600 cursor-pointer shrink-0"
                  />
                  <span className="text-sm text-slate-800 leading-snug">
                    <span className="font-bold text-slate-900">I Agree to All Rules:</span> I
                    completed the YouTube &amp; Facebook steps above.
                  </span>
                </label>
              </div>
            </div>

            {/* Step 2: Simple Name & Email Form + Thank You Screen */}
            <div className="lg:col-span-6 flex flex-col justify-between bg-white">
              <div className="px-6 py-4 bg-[#0F172A] text-white flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold">
                    {receipt ? 'Thank You for Joining!' : 'Step 2: Enter Your Details'}
                  </h2>
                  <p className="text-xs text-slate-300">
                    {receipt
                      ? 'Weekly Lucky Draw confirmation'
                      : 'First Name, Last Name & protected Email field'}
                  </p>
                </div>
                <span className="text-xs font-semibold text-amber-400 shrink-0">Weekly Draw</span>
              </div>

              <div className="p-6 flex-1 flex flex-col justify-between">
                {receipt ? (
                  <div className="flex flex-col justify-center h-full py-2 space-y-5">
                    <div>
                      <div className="inline-flex items-center gap-2 text-emerald-700 text-sm font-bold mb-2">
                        <CheckCircle2 className="w-5 h-5" />
                        Thank You, {receipt.firstName}!
                      </div>
                      <h3 className="text-2xl font-bold text-slate-900 mb-2">
                        You Have Joined the Lucky Draw!
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        Thank you for participating. Our Lucky Draw runs{' '}
                        <span className="font-semibold text-slate-900">every week</span> — simply
                        wait for this week&apos;s draw announcement. If your name is picked, we will
                        send your {config.prizeName} directly to your email.
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs text-amber-950">
                      <CalendarClock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <span>
                        <span className="font-bold">Weekly Schedule:</span> This giveaway system runs
                        every week. One entry per email keeps it fair for everyone.
                      </span>
                    </div>

                    <div className="p-5 rounded-xl bg-[#0F172A] text-white space-y-4">
                      <div className="flex items-center justify-between gap-4 border-b border-slate-700 pb-4">
                        <div>
                          <p className="text-xs text-amber-400 flex items-center gap-1.5">
                            <Ticket className="w-3.5 h-3.5" />
                            Your Lucky Draw Number
                          </p>
                          <p className="text-2xl font-mono font-bold text-white tabular-nums mt-1">
                            {receipt.ticketCode}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleCopyTicket}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold hover:bg-amber-300 transition-colors cursor-pointer shrink-0"
                        >
                          {copiedTicket ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                        <div>
                          <p className="text-xs text-slate-400">Full Name</p>
                          <p className="font-semibold text-white mt-0.5">
                            {receipt.firstName} {receipt.lastName}
                          </p>
                        </div>
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs text-slate-400">Email (Hidden for Privacy)</p>
                            <button
                              type="button"
                              onClick={() => setShowReceiptEmail((v) => !v)}
                              className="text-xs text-amber-400 hover:text-amber-300 inline-flex items-center gap-1 cursor-pointer"
                            >
                              {showReceiptEmail ? (
                                <>
                                  <EyeOff className="w-3 h-3" /> Hide
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3 h-3" /> Show
                                </>
                              )}
                            </button>
                          </div>
                          <p className="font-semibold font-mono text-white mt-0.5 break-all">
                            {showReceiptEmail ? receipt.email : maskEmail(receipt.email)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="flex flex-col justify-between h-full">
                    <div>
                      {!config.registrationOpen && (
                        <div className="mb-4 p-3.5 rounded-xl border border-amber-300 bg-amber-50 flex items-start gap-2.5 text-xs text-amber-900">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>Entries are paused right now. Please check back for next week.</span>
                        </div>
                      )}

                      <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label
                              htmlFor="firstName"
                              className="block text-sm font-semibold text-slate-800 mb-1.5"
                            >
                              First Name
                            </label>
                            <input
                              id="firstName"
                              type="text"
                              required
                              maxLength={ENTRY_LIMITS.firstNameMax}
                              value={firstName}
                              onChange={(e) => setFirstName(e.target.value)}
                              placeholder="First name"
                              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-slate-900 placeholder:text-slate-400 text-sm focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="lastName"
                              className="block text-sm font-semibold text-slate-800 mb-1.5"
                            >
                              Last Name
                            </label>
                            <input
                              id="lastName"
                              type="text"
                              required
                              maxLength={ENTRY_LIMITS.lastNameMax}
                              value={lastName}
                              onChange={(e) => setLastName(e.target.value)}
                              placeholder="Last name"
                              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-slate-900 placeholder:text-slate-400 text-sm focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label
                              htmlFor="email"
                              className="block text-sm font-semibold text-slate-800"
                            >
                              Email Address
                            </label>
                            <span className="text-[11px] text-slate-500">
                              {showEmailInput ? 'Visible' : 'Hidden for privacy'}
                            </span>
                          </div>
                          <div className="relative">
                            <input
                              id="email"
                              type={showEmailInput ? 'email' : 'password'}
                              inputMode="email"
                              autoComplete="email"
                              required
                              maxLength={ENTRY_LIMITS.emailMax}
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="example@gmail.com"
                              className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-slate-900 placeholder:text-slate-400 text-sm focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                            />
                            <button
                              type="button"
                              onClick={() => setShowEmailInput((v) => !v)}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition-colors cursor-pointer"
                              aria-label={showEmailInput ? 'Hide email' : 'Show email'}
                              title={showEmailInput ? 'Hide email' : 'Show email'}
                            >
                              {showEmailInput ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                          <p className="text-xs text-slate-500 mt-1.5">
                            Hidden by default for screen recording safety. Lucky Draw runs every
                            week!
                          </p>
                        </div>
                      </div>

                      <div
                        className={`mt-5 p-3.5 rounded-xl border flex items-center gap-2.5 text-xs font-medium ${
                          allConditionsChecked
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                            : 'bg-amber-50 border-amber-300 text-amber-900'
                        }`}
                      >
                        {allConditionsChecked ? (
                          <>
                            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>All 4 rules ticked! Ready to join this week&apos;s draw.</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>Please tick all 4 boxes in Step 1 first.</span>
                          </>
                        )}
                      </div>

                      {errorMessage && (
                        <div
                          role="alert"
                          className="mt-4 p-3.5 rounded-xl border border-red-300 bg-red-50 flex items-start gap-2.5 text-xs text-red-700"
                        >
                          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                          <span>{errorMessage}</span>
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={!canSubmit}
                      className={`mt-6 w-full py-3.5 px-6 rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-2 ${
                        canSubmit
                          ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer shadow-sm'
                          : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {!allConditionsChecked && <Lock className="w-4 h-4" />}
                      {submitting
                        ? 'Saving...'
                        : allConditionsChecked
                        ? 'Join Lucky Draw'
                        : 'Tick All 4 Rules to Join'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Rich Deep-Navy Footer with Vibrant Social Buttons & Contact Us */}
      <footer className="bg-[#0F172A] text-white border-t border-slate-800 mt-8">
        <div className="max-w-[1000px] mx-auto px-5 py-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="text-base font-bold text-white">GNB Mentor</p>
              <p className="text-xs text-slate-300 mt-0.5">
                Weekly Lucky Draw · Follow our official channels or contact us anytime.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={GNB_MENTOR_LINKS.youtube}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-semibold text-white transition-colors"
              >
                YouTube
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={GNB_MENTOR_LINKS.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-xs font-semibold text-white transition-colors"
              >
                Facebook
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={GNB_MENTOR_LINKS.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-xs font-semibold text-white transition-colors"
              >
                Instagram
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={GNB_MENTOR_LINKS.pinterest}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-xs font-semibold text-white transition-colors"
              >
                Pinterest
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={GNB_MENTOR_LINKS.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-xs font-semibold text-white transition-colors"
              >
                <Globe className="w-3.5 h-3.5" />
                gnbmentor.com
              </a>
              <button
                type="button"
                onClick={onOpenContact}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5" />
                Contact Us
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
            <p>
              WhatsApp: {GNB_MENTOR_LINKS.phoneDisplay} · Email: {GNB_MENTOR_LINKS.email}
            </p>
            <a
              href="/admin"
              onClick={(e) => {
                e.preventDefault();
                onNavigateAdmin();
              }}
              className="text-amber-400 hover:text-amber-300 font-semibold transition-colors"
            >
              Admin Backend
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
