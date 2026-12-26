import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { FileUpload } from '../../components/common/FileUpload';
import { EmptyState } from '../../components/common/EmptyState';
import { getDeadlineInfo } from '../../utils/dates';
import { formatDate } from '../../utils/format';

const schema = z.object({
  candidateName: z.string().trim().min(2, 'Enter your full name.'),
  candidateEmail: z.string().email('Enter a valid email address.'),
  phone: z.string().trim().min(8, 'Enter a valid phone number.'),
  location: z.string().trim().min(2, 'Enter your current city.'),
  education: z.string().trim().min(2, 'Enter your education details.'),
  skills: z.string().trim().min(2, 'List at least one skill (comma-separated).'),
  experience: z.string().trim().min(2, 'Enter your experience or "Fresher".'),
});

type FormValues = z.infer<typeof schema>;

export function ApplyJobPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { jobs, candidateProfile, submitApplication } = useAppData();
  const { showToast } = useToast();

  const job = jobs.find((j) => j.id === id && !j.archivedAt);
  const deadlinePassed = job ? getDeadlineInfo(job.deadline).state === 'Overdue' : false;
  const acceptingApplications = job?.status === 'Published' && !deadlinePassed;
  const hasSavedResume = Boolean(candidateProfile.resumeName?.trim());
  const [resume, setResume] = useState<File | null>(null);
  const [useSavedResume, setUseSavedResume] = useState(hasSavedResume);
  const [resumeError, setResumeError] = useState('');
  const [reviewData, setReviewData] = useState<FormValues | null>(null);
  const [submittedAppId, setSubmittedAppId] = useState('');
  const resumeName = useSavedResume ? candidateProfile.resumeName : resume?.name ?? '';

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      candidateName: candidateProfile.name,
      candidateEmail: candidateProfile.email,
      phone: candidateProfile.phone,
      location: candidateProfile.location,
      education: `${candidateProfile.education}, ${candidateProfile.college} (${candidateProfile.graduationYear})`,
      skills: candidateProfile.skills.join(', '),
      experience: candidateProfile.experience,
    },
  });

  if (!job || !acceptingApplications) {
    return (
      <EmptyState
        title="Job unavailable"
        description={
          job
            ? deadlinePassed
              ? `The application deadline was ${formatDate(job.deadline)}.`
              : 'This job is no longer accepting new applications.'
            : 'We could not locate this job posting.'
        }
        action={<Link to="/candidate/jobs" className="btn">Browse Jobs</Link>}
      />
    );
  }

  if (submittedAppId) {
    return (
      <div className="yg-card mx-auto max-w-xl p-8 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <h2 className="mt-4 font-display text-2xl font-extrabold text-brand-900">
          Application submitted!
        </h2>
        <p className="mt-2 text-sm text-brand-900/70">
          Your application for <strong>{job.title}</strong> at {job.company} has been saved in demo state and queued for screening preview.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => navigate(`/candidate/applications/${submittedAppId}`)} className="btn">
            Track Application
          </button>
          <Link to="/candidate/jobs" className="btn-secondary">
            Browse More Jobs
          </Link>
        </div>
      </div>
    );
  }

  const onReview = handleSubmit((values) => {
    if (!resumeName) {
      setResumeError('Attach your resume (.pdf, .doc, or .docx) before continuing.');
      return;
    }
    setResumeError('');
    setReviewData(values);
  });

  const onConfirmSubmit = () => {
    if (!reviewData || !resumeName) return;
    const created = submitApplication({
      jobId: job.id,
      candidateName: reviewData.candidateName,
      candidateEmail: reviewData.candidateEmail,
      phone: reviewData.phone,
      location: reviewData.location,
      education: reviewData.education,
      skills: reviewData.skills.split(',').map((s) => s.trim()).filter(Boolean),
      experience: reviewData.experience,
      resumeName,
    });
    setSubmittedAppId(created.id);
    showToast('Application submitted', 'success', `Applied to ${job.title} at ${job.company}.`);
  };

  return (
    <div className="max-w-2xl space-y-5">
      <Link to={`/candidate/jobs/${job.id}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" />
        Back to job details
      </Link>

      <div className="yg-card p-6 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-wider text-brand-600">
          {reviewData ? 'Step 2 of 2 · Review' : 'Step 1 of 2 · Application Form'}
        </p>
        <h2 className="mt-1 font-display text-2xl font-extrabold text-brand-900">
          Apply for {job.title}
        </h2>
        <p className="mt-1 text-sm text-brand-900/60">{job.company} · {job.location}</p>

        {reviewData ? (
          <div className="mt-6 space-y-5">
            <dl className="grid gap-4 rounded-2xl border border-brand-100 bg-brand-50/40 p-5 text-sm sm:grid-cols-2">
              <div><dt className="text-xs font-semibold text-brand-900/55">Full name</dt><dd className="font-semibold text-brand-900">{reviewData.candidateName}</dd></div>
              <div><dt className="text-xs font-semibold text-brand-900/55">Email</dt><dd className="font-semibold text-brand-900">{reviewData.candidateEmail}</dd></div>
              <div><dt className="text-xs font-semibold text-brand-900/55">Phone</dt><dd className="font-semibold text-brand-900">{reviewData.phone}</dd></div>
              <div><dt className="text-xs font-semibold text-brand-900/55">Location</dt><dd className="font-semibold text-brand-900">{reviewData.location}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs font-semibold text-brand-900/55">Education</dt><dd className="font-semibold text-brand-900">{reviewData.education}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs font-semibold text-brand-900/55">Skills</dt><dd className="font-semibold text-brand-900">{reviewData.skills}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs font-semibold text-brand-900/55">Resume</dt><dd className="font-semibold text-brand-700">{resumeName}</dd></div>
            </dl>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={onConfirmSubmit} className="btn">
                Submit Application
              </button>
              <button type="button" onClick={() => setReviewData(null)} className="btn-secondary">
                Edit Details
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={onReview} noValidate className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-semibold text-brand-900">Full name</label>
                <input {...register('candidateName')} className="input" />
                {errors.candidateName && <p className="mt-1 text-xs text-rose-600">{errors.candidateName.message}</p>}
              </div>
              <div>
                <label className="mb-1 block text-sm font-semibold text-brand-900">Email</label>
                <input type="email" {...register('candidateEmail')} className="input" />
                {errors.candidateEmail && <p className="mt-1 text-xs text-rose-600">{errors.candidateEmail.message}</p>}
              </div>
              <div>
                <label className="mb-1 block text-sm font-semibold text-brand-900">Phone</label>
                <input {...register('phone')} className="input" />
                {errors.phone && <p className="mt-1 text-xs text-rose-600">{errors.phone.message}</p>}
              </div>
              <div>
                <label className="mb-1 block text-sm font-semibold text-brand-900">Location</label>
                <input {...register('location')} className="input" />
                {errors.location && <p className="mt-1 text-xs text-rose-600">{errors.location.message}</p>}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold text-brand-900">Education</label>
              <input {...register('education')} className="input" />
              {errors.education && <p className="mt-1 text-xs text-rose-600">{errors.education.message}</p>}
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold text-brand-900">Skills (comma-separated)</label>
              <input {...register('skills')} className="input" />
              {errors.skills && <p className="mt-1 text-xs text-rose-600">{errors.skills.message}</p>}
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold text-brand-900">Experience</label>
              <input {...register('experience')} className="input" />
              {errors.experience && <p className="mt-1 text-xs text-rose-600">{errors.experience.message}</p>}
            </div>

            {useSavedResume && hasSavedResume ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                      Saved resume attached
                    </p>
                    <p className="mt-0.5 break-words text-sm font-semibold text-brand-900">
                      {candidateProfile.resumeName}
                    </p>
                    <p className="mt-0.5 text-xs text-brand-900/60">
                      {typeof candidateProfile.resumeSizeKb === 'number'
                        ? `${candidateProfile.resumeSizeKb} KB`
                        : 'Resume on file'}
                      {candidateProfile.resumeUpdatedAt
                        ? ` · Updated ${formatDate(candidateProfile.resumeUpdatedAt)}`
                        : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUseSavedResume(false);
                      setResume(null);
                      setResumeError('');
                    }}
                    className="btn-secondary shrink-0 px-3.5 py-2 text-xs"
                  >
                    Upload a different resume
                  </button>
                </div>
              </div>
            ) : (
              <>
                {hasSavedResume && (
                  <button
                    type="button"
                    onClick={() => {
                      setUseSavedResume(true);
                      setResume(null);
                      setResumeError('');
                    }}
                    className="link text-xs"
                  >
                    Use saved resume ({candidateProfile.resumeName}) instead
                  </button>
                )}
                <FileUpload
                  label="Resume upload"
                  accept=".pdf,.doc,.docx"
                  maxSizeMb={5}
                  helperText="PDF, DOC, or DOCX · Max 5 MB"
                  selectedFile={resume}
                  onSelect={(f) => {
                    setResume(f);
                    if (f) setResumeError('');
                  }}
                  error={resumeError}
                />
              </>
            )}

            <button type="submit" className="btn w-full py-3 sm:w-auto sm:px-8">
              Review Application
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
