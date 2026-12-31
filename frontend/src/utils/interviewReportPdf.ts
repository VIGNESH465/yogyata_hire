import type { PipelineRecruiterResponse } from '../types/pipeline';
import { formatDateTime } from './format';

function pdfSafe(value: string): string {
  return value
    .replace(/₹/g, 'INR ')
    .replace(/[–—]/g, '-')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/•/g, '-')
    .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, ' ');
}

function safeFileName(value: string): string {
  return value.replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '') || 'report';
}

/** Generates a complete interview marks + Q&A + debugging solution PDF report locally in the browser. */
export async function downloadInterviewReportPdf(report: PipelineRecruiterResponse): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;
  let y = 0;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin - 26) {
      doc.addPage();
      y = margin;
    }
  };

  const writeText = (
    text: string,
    opts?: { bold?: boolean; mono?: boolean; size?: number; color?: [number, number, number]; gap?: number; indent?: number },
  ) => {
    const size = opts?.size ?? 9.5;
    const indent = opts?.indent ?? 0;
    const lineHeight = size * 1.4;
    doc.setFont(opts?.mono ? 'courier' : 'helvetica', opts?.bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    const color = opts?.color ?? [30, 41, 59];
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(pdfSafe(text), contentWidth - indent) as string[];
    lines.forEach((line) => {
      ensureSpace(lineHeight + 2);
      doc.text(line, margin + indent, y);
      y += lineHeight;
    });
    y += opts?.gap ?? 0;
  };

  const writeSectionTitle = (title: string) => {
    ensureSpace(34);
    y += 8;
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y - 12, contentWidth, 22, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 42, 86);
    doc.text(pdfSafe(title), margin + 8, y + 3);
    y += 22;
  };

  const writeCodeBlock = (label: string, code: string | null | undefined) => {
    if (!code) return;
    writeText(label, { bold: true, size: 9.5, color: [51, 65, 85], gap: 2 });
    const lines = doc.splitTextToSize(pdfSafe(code), contentWidth - 18) as string[];
    doc.setFont('courier', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(15, 23, 42);
    lines.forEach((line) => {
      ensureSpace(12);
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y - 8, contentWidth, 11, 'F');
      doc.text(line, margin + 8, y);
      y += 10.5;
    });
    y += 8;
  };

  // Header Banner
  doc.setFillColor(15, 42, 86);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('YOGYATA - AI INTERVIEW EVALUATION & SOLUTIONS REPORT', margin, 34);
  doc.setFontSize(18);
  doc.text(pdfSafe(report.candidate_name), margin, 58);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(pdfSafe(`${report.job_title}  |  ${report.company_name ?? 'Employer'}  |  ${report.candidate_email}`), margin, 76);
  y = 112;

  // Score Summary Table
  writeSectionTitle('1. Candidate Marks & Vacancy-Based Eligibility');
  const rows: [string, string][] = [
    [
      'Resume Screening Score (Cutoff: 60/100)',
      report.resume_score != null ? `${report.resume_score.toFixed(1)} / 100 (${report.resume_eligible ? 'ELIGIBLE' : 'BELOW CUTOFF'})` : 'Not evaluated',
    ],
    [
      'Assessment Score (Pass: 80%, Time: 25m)',
      report.assessment_score != null
        ? `${report.assessment_score.toFixed(1)}% (${report.assessment_passed ? 'PASSED' : 'NOT PASSED'}) | Tab switches: ${report.assessment_tab_switches}/${report.max_tab_switches}`
        : 'Not submitted',
    ],
    [
      'Project Debugging Score (Pass: 85%, Time: 50m)',
      report.debug_score != null
        ? `${report.debug_score.toFixed(1)}% (${report.debug_passed ? 'PASSED' : 'NOT PASSED'}) | Tab switches: ${report.debug_tab_switches}/${report.max_tab_switches}`
        : 'Not submitted',
    ],
    [
      `Overall Weighted Score (Vacancies: ${report.vacancies_snapshot ?? report.vacancies_count})`,
      report.final_overall_score != null
        ? `${report.final_overall_score.toFixed(1)}% (Required cutoff: ${(report.final_cutoff_percentage ?? 70).toFixed(0)}%)`
        : 'Pending completion',
    ],
    [
      'Final Interview Status',
      report.recruiter_decision
        ? report.recruiter_decision.toUpperCase()
        : report.final_cleared === true
          ? 'CLEARED - WAITING FOR HR ROUND'
          : report.final_cleared === false
            ? 'DID NOT CLEAR'
            : report.stage.replace(/_/g, ' ').toUpperCase(),
    ],
  ];

  rows.forEach(([label, value]) => {
    ensureSpace(18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(pdfSafe(label), margin + 4, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafe(value), margin + 235, y);
    y += 16;
  });

  if (report.matching_skills.length > 0 || report.missing_skills.length > 0) {
    y += 4;
    writeText(`Matched Skills: ${report.matching_skills.join(', ') || 'None'}`, { size: 8.8, gap: 3 });
    writeText(`Unverified / Missing Skills: ${report.missing_skills.join(', ') || 'None'}`, { size: 8.8, gap: 6 });
  }
  if (report.resume_summary) {
    writeText(`Screening Summary: ${report.resume_summary}`, { size: 8.8, color: [71, 85, 105], gap: 6 });
  }

  // Assessment Q&A
  writeSectionTitle(`2. Assessment Questions, Candidate Responses & Solutions (${report.assessment_questions_full.length})`);
  if (report.assessment_questions_full.length === 0) {
    writeText('No assessment questions recorded.', { size: 9, color: [100, 116, 139], gap: 6 });
  } else {
    report.assessment_questions_full.forEach((q, idx) => {
      ensureSpace(64);
      const statusLabel = q.is_correct === true ? 'CORRECT' : q.is_correct === false ? 'INCORRECT' : 'NOT ANSWERED';
      writeText(`Q${idx + 1}. [${q.source.toUpperCase()} | ${q.category}] ${q.prompt}`, { bold: true, size: 9.2, gap: 2 });
      writeText(`Candidate Answer: ${q.selected_answer ?? '(No answer)'}  [${statusLabel}]`, {
        size: 8.8,
        indent: 12,
        color: q.is_correct ? [22, 101, 52] : [153, 27, 27],
        gap: 1,
      });
      writeText(`Correct Solution: ${q.correct_answer}`, { size: 8.8, indent: 12, color: [15, 42, 86], gap: 1 });
      if (q.explanation) {
        writeText(`Explanation: ${q.explanation}`, { size: 8.4, indent: 12, color: [71, 85, 105], gap: 6 });
      } else {
        y += 4;
      }
    });
  }
  if (report.assessment_auto_submitted_reason) {
    writeText(`Note: ${report.assessment_auto_submitted_reason}`, { bold: true, size: 8.8, color: [180, 83, 9], gap: 6 });
  }

  // Project Debugging Challenge
  writeSectionTitle('3. Project Debugging Challenge, Response & Expected Solution');
  if (!report.debug_project_title) {
    writeText('Debugging challenge has not been unlocked or generated yet.', { size: 9, color: [100, 116, 139], gap: 6 });
  } else {
    writeText(`Project: ${report.debug_project_title} (${report.debug_language ?? 'code'})`, { bold: true, size: 10, gap: 3 });
    if (report.debug_project_overview) {
      writeText(`Overview: ${report.debug_project_overview}`, { size: 8.8, gap: 4 });
    }
    if (report.debug_problem_description) {
      writeText(`Problem Statement:\n${report.debug_problem_description}`, { size: 8.8, gap: 6 });
    }
    writeCodeBlock('Buggy Starter Code:', report.debug_starter_code);
    writeCodeBlock('Candidate Submitted Code:', report.debug_candidate_code || '(Not submitted)');
    writeCodeBlock('Expected Solution:', report.debug_expected_solution);

    const fixed = report.debug_evaluation_details?.fixed_issues ?? [];
    const remaining = report.debug_evaluation_details?.remaining_issues ?? [];
    if (report.debug_feedback) {
      writeText(`Evaluation Feedback: ${report.debug_feedback}`, { size: 9, bold: true, gap: 3 });
    }
    if (fixed.length > 0) {
      writeText(`Fixed Issues: ${fixed.join(' | ')}`, { size: 8.6, color: [22, 101, 52], gap: 2 });
    }
    if (remaining.length > 0) {
      writeText(`Remaining Issues: ${remaining.join(' | ')}`, { size: 8.6, color: [153, 27, 27], gap: 4 });
    }
    if (report.debug_auto_submitted_reason) {
      writeText(`Note: ${report.debug_auto_submitted_reason}`, { bold: true, size: 8.8, color: [180, 83, 9], gap: 6 });
    }
  }

  // HR Message
  if (report.hr_message) {
    writeSectionTitle('4. Automated HR Decision Message');
    writeText(report.hr_message, { size: 9, gap: 6 });
    if (report.recruiter_decided_at) {
      writeText(`Decided on: ${formatDateTime(report.recruiter_decided_at)}`, { size: 8.2, color: [100, 116, 139], gap: 4 });
    }
  }

  // Footer
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 138, 170);
    doc.text(`Yogyata AI Interview Report - ${report.application_id}`, margin, pageHeight - 20);
    doc.text(`Page ${p} of ${pages}`, pageWidth - margin, pageHeight - 20, { align: 'right' });
  }

  doc.save(`Interview_Report_${safeFileName(report.candidate_name)}_${safeFileName(report.job_title)}.pdf`);
}
