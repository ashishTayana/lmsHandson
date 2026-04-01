'use client';

import { LearnerDirectoryTable } from '@/components/learners/learner-directory-table';

export default function TrainerLearnersPage() {
  return (
    <div className="space-y-6">
      <LearnerDirectoryTable basePath="/trainer/learners" />
    </div>
  );
}
