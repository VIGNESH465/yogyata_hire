import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { JobType } from '../../types';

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
  status: z.enum(['Published', 'Draft']),
});

type FormValues = z.infer<typeof schema>;

export function CreateJobPage() {
  const navigate = useNavigate();
  const { createJob, recruiterProfile } = useAppData();
  const { showToast } = useToast();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      department: 'Engineering',
      category: 'Software Engineering',
      type: 'Full-time',
      workMode: 'Hybrid',
      experience: '0–2 years',
      salaryRange: '₹6,00,000 – ₹9,00,000',
      deadline: '2027-02-15',
      status: 'Published',
    },
  });

  const onSubmit = handleSubmit((values) => {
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
      skills: values.skills.split(',').map((s) => s.trim()).filter(Boolean),
      deadline: values.deadline,
      description: values.description,
      responsibilities: [
        'Collaborate cross-functionally to deliver key product milestones',
        'Write maintainable, tested, well-documented solutions',
      ],
      requirements: [
        `Relevant experience (${values.experience})`,
        `Hands-on proficiency in ${values.skills}`,
      ],
      status: values.status,
    });
    showToast('Job created', 'success', `${job.title} saved as ${job.status}.`);
    navigate('/recruiter/jobs');
  });

  return (
    <div className="max-w-3xl">
      <Link to="/recruiter/jobs" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" />
        Back to job management
      </Link>

      <PageHeader
        title="Create Job"
        subtitle="Define the role details, skills, timeline, and publication status."
      />

      <form onSubmit={onSubmit} noValidate className="yg-card space-y-5 p-6 sm:p-8">
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-brand-900">Job title</label>
          <input {...register('title')} className="input" placeholder="e.g. Full Stack Engineer" />
          {errors.title && <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-brand-900">Department</label>
            <input {...register('department')} className="input" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-brand-900">Category</label>
            <input {...register('category')} className="input" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-brand-900">Employment type</label>
            <select {...register('type')} className="input">
              <option value="Full-time">Full-time</option>
              <option value="Part-time">Part-time</option>
              <option value="Internship">Internship</option>
              <option value="Contract">Contract</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-brand-900">Work mode</label>
            <select {...register('workMode')} className="input">
              <option value="Hybrid">Hybrid</option>
              <option value="Remote">Remote</option>
              <option value="Onsite">Onsite</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-brand-900">Location</label>
            <input {...register('location')} className="input" placeholder="Chennai" />
            {errors.location && <p className="mt-1 text-xs text-rose-600">{errors.location.message}</p>}
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-brand-900">Experience</label>
            <input {...register('experience')} className="input" placeholder="0–2 years" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-brand-900">Compensation range</label>
            <input {...register('salaryRange')} className="input" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-brand-900">Application deadline</label>
            <input type="date" {...register('deadline')} className="input" />
            {errors.deadline && <p className="mt-1 text-xs text-rose-600">{errors.deadline.message}</p>}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-brand-900">Required skills (comma-separated)</label>
          <input {...register('skills')} className="input" placeholder="React, TypeScript, Node.js" />
          {errors.skills && <p className="mt-1 text-xs text-rose-600">{errors.skills.message}</p>}
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-brand-900">Job description</label>
          <textarea rows={4} {...register('description')} className="input resize-none" placeholder="Describe the role, goals, and team context…" />
          {errors.description && <p className="mt-1 text-xs text-rose-600">{errors.description.message}</p>}
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-brand-900">Publication status</label>
          <select {...register('status')} className="input sm:w-52">
            <option value="Published">Publish immediately</option>
            <option value="Draft">Save as draft</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <button type="submit" className="btn">Create Job Opening</button>
          <Link to="/recruiter/jobs" className="btn-secondary">Cancel</Link>
        </div>
      </form>
    </div>
  );
}
