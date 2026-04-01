'use client';

import { LearnerDirectoryTable } from '@/components/learners/learner-directory-table';

export default function AdminLearnersPage() {
  return (
    <div className="space-y-6">
      <LearnerDirectoryTable basePath="/admin/learners" />
    </div>
  );
}
