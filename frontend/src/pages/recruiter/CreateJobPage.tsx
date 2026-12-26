import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { EmptyState } from '../../components/common/EmptyState';
import { JobStatus, JobType } from '../../types';

const schema = z.object({
  title: z.string().trim().min(3, 'Enter a job title.'),
  department: z.string().trim().min(2, 'Enter a department.'),
  category: z.string().trim().min(2, 'Enter a category.'),
  type: z.enum(['Full-time', 'Part-time', 'Internship', 'Contract']),
  workMode: z.enum(['Onsite', 'Hybrid', 'Remote']),
  location: z.string().trim().min(2, 'Enter a location.'),
  experience: z.string().trim().min(1, 'Enter required experience.'),
  salaryRange: z.string().trim().min(1, 'Enter compensation range.'),
  skills: z.string().trim().min(2, 'Enter at least one skill (comma-separated).'),
  deadline: z.string().min(1, 'Select an application deadline.'),
  description: z.string().trim().min(15, 'Provide a concise job description.'),
  responsibilities: z.string().optional(),
  requirements: z.string().optional(),
  status: z.enum(['Published', 'Draft', 'Paused', 'Closed']),
});

type FormValues = z.infer<typeof schema>;

const DEFAULT_VALUES: FormValues = {
  title: '',
  department: 'Engineering',
  category: 'Software Engineering',
  type: 'Full-time',
  workMode: 'Hybrid',
  location: '',
  experience: '0–2 years',
  salaryRange: '₹6,00,000 – ₹9,00,000',
  skills: '',
  deadline: '2027-02-15',
  description: '',
  responsibilities: '',
  requirements: '',
  status: 'Published',
};

function splitLines(value?: string): string[] {
  return (value ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export function CreateJobPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { jobs, createJob, updateJob, recruiterProfile } = useAppData();
  const { showToast } = useToast();

  const existing = id ? jobs.find((job) => job.id === id) : undefined;
  const isEdit = Boolean(id);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: existing
      ? {
          title: existing.title,
          department: existing.department,
          category: existing.category,
          type: existing.type,
          workMode: existing.workMode,
          location: existing.location,
          experience: existing.experience,
          salaryRange: existing.salaryRange,
          skills: existing.skills.join(', '),
          deadline: existing.deadline,
          description: existing.description,
          responsibilities: existing.responsibilities.join('\n'),
          requirements: existing.requirements.join('\n'),
          status: existing.status,
        }
      : DEFAULT_VALUES,
  });

  if (isEdit && !existing) {
    return (
      <EmptyState
        title="Job not found"
        description="This job may have been removed or the link is outdated."
        action={
          <Link to="/recruiter/jobs" className="btn">
            Back to job management
          </Link>
        }
      />
    );
  }

  const onSubmit = handleSubmit((values) => {
    const skills = values.skills.split(',').map((s) => s.trim()).filter(Boolean);
    const responsibilities =
      splitLines(values.responsibilities).length > 0
        ? splitLines(values.responsibilities)
        : [
            'Collaborate cross-functionally to deliver key product milestones',
            'Write maintainable, tested, well-documented solutions',
          ];
    const requirements =
      splitLines(values.requirements).length > 0
        ? splitLines(values.requirements)
        : [`Relevant experience (${values.experience})`, `Hands-on proficiency in ${values.skills}`];

    if (existing) {
      updateJob(existing.id, {
        title: values.title,
        department: values.department,
        category: values.category,
        type: values.type as JobType,
        workMode: values.workMode,
        location: values.location,
        experience: values.experience,
        salaryRange: values.salaryRange,
        skills,
        deadline: values.deadline,
        description: values.description,
        responsibilities,
        requirements,
        status: values.status as JobStatus,
      });
      showToast('Job updated', 'success', `${values.title} saved as ${values.status}.`);
    } else {
      const job = createJob({
        title: values.title,
        company: recruiterProfile.company,
        department: values.department,
        category: values.category,
        type: values.type as JobType,
        workMode: values.workMode,
        location: values.location,
        experience: values.experience,
        salaryRange: values.salaryRange,
        skills,
        deadline: values.deadline,
        description: values.description,
        responsibilities,
        requirements,
        status: values.status as JobStatus,
      });
      showToast('Job created', 'success', `${job.title} saved as ${job.status}.`);
    }
    navigate('/recruiter/jobs');
  });

  return (
    <div className="max-w-3xl">
      <Link
        to="/recruiter/jobs"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to job management
      </Link>

      <PageHeader
        title={isEdit ? 'Edit Job' : 'Create Job'}
        subtitle={
          isEdit
            ? 'Update the role details, requirements, timeline, and publication status.'
            : 'Define the role details, skills, timeline, and publication status.'
        }
      />

      <form onSubmit={onSubmit} noValidate className="yg-card space-y-5 p-6 sm:p-8">
        <div>
          <label htmlFor="job-title" className="mb-1.5 block text-sm font-semibold text-brand-900">
            Job title
          </label>
          <input id="job-title" {...register('title')} className="input" placeholder="e.g. Full Stack Engineer" />
          {errors.title && <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="job-department" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Department
            </label>
            <input id="job-department" {...register('department')} className="input" />
            {errors.department && <p className="mt-1 text-xs text-rose-600">{errors.department.message}</p>}
          </div>
          <div>
            <label htmlFor="job-category" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Category
            </label>
            <input id="job-category" {...register('category')} className="input" />
            {errors.category && <p className="mt-1 text-xs text-rose-600">{errors.category.message}</p>}
          </div>
          <div>
            <label htmlFor="job-type" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Employment type
            </label>
            <select id="job-type" {...register('type')} className="input">
              <option value="Full-time">Full-time</option>
              <option value="Part-time">Part-time</option>
              <option value="Internship">Internship</option>
              <option value="Contract">Contract</option>
            </select>
          </div>
          <div>
            <label htmlFor="job-mode" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Work mode
            </label>
            <select id="job-mode" {...register('workMode')} className="input">
              <option value="Hybrid">Hybrid</option>
              <option value="Remote">Remote</option>
              <option value="Onsite">Onsite</option>
            </select>
          </div>
          <div>
            <label htmlFor="job-location" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Location
            </label>
            <input id="job-location" {...register('location')} className="input" placeholder="Chennai" />
            {errors.location && <p className="mt-1 text-xs text-rose-600">{errors.location.message}</p>}
          </div>
          <div>
            <label htmlFor="job-experience" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Experience
            </label>
            <input id="job-experience" {...register('experience')} className="input" placeholder="0–2 years" />
            {errors.experience && <p className="mt-1 text-xs text-rose-600">{errors.experience.message}</p>}
          </div>
          <div>
            <label htmlFor="job-salary" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Compensation range
            </label>
            <input id="job-salary" {...register('salaryRange')} className="input" />
            {errors.salaryRange && <p className="mt-1 text-xs text-rose-600">{errors.salaryRange.message}</p>}
          </div>
          <div>
            <label htmlFor="job-deadline" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Application deadline
            </label>
            <input id="job-deadline" type="date" {...register('deadline')} className="input" />
            {errors.deadline && <p className="mt-1 text-xs text-rose-600">{errors.deadline.message}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="job-skills" className="mb-1.5 block text-sm font-semibold text-brand-900">
            Required skills (comma-separated)
          </label>
          <input id="job-skills" {...register('skills')} className="input" placeholder="React, TypeScript, Node.js" />
          {errors.skills && <p className="mt-1 text-xs text-rose-600">{errors.skills.message}</p>}
          <p className="mt-1 text-xs text-brand-900/55">
            These skills are used by AI Resume Screening to identify matched and missing skills.
          </p>
        </div>

        <div>
          <label htmlFor="job-description" className="mb-1.5 block text-sm font-semibold text-brand-900">
            Job description
          </label>
          <textarea
            id="job-description"
            rows={4}
            {...register('description')}
            className="input resize-none"
            placeholder="Describe the role, goals, and team context…"
          />
          {errors.description && <p className="mt-1 text-xs text-rose-600">{errors.description.message}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="job-responsibilities" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Responsibilities (one per line)
            </label>
            <textarea
              id="job-responsibilities"
              rows={4}
              {...register('responsibilities')}
              className="input resize-none"
              placeholder="Build and maintain responsive interfaces&#10;Collaborate with designers and backend engineers"
            />
          </div>
          <div>
            <label htmlFor="job-requirements" className="mb-1.5 block text-sm font-semibold text-brand-900">
              Requirements (one per line)
            </label>
            <textarea
              id="job-requirements"
              rows={4}
              {...register('requirements')}
              className="input resize-none"
              placeholder="2+ years of React experience&#10;Strong TypeScript fundamentals"
            />
          </div>
        </div>

        <div>
          <label htmlFor="job-status" className="mb-1.5 block text-sm font-semibold text-brand-900">
            Publication status
          </label>
          <select id="job-status" {...register('status')} className="input sm:w-52">
            <option value="Published">Published — visible to candidates</option>
            <option value="Draft">Draft — hidden from candidates</option>
            {isEdit && <option value="Paused">Paused — temporarily hidden</option>}
            {isEdit && <option value="Closed">Closed — no new applications</option>}
          </select>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <button type="submit" className="btn">
            {isEdit ? 'Save Changes' : 'Create Job Opening'}
          </button>
          <Link to="/recruiter/jobs" className="btn-secondary">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
