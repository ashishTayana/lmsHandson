import { TrainerLayout } from '@/components/layouts/trainer-layout';

export default function TrainerLayoutWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <TrainerLayout>
      {children}
    </TrainerLayout>
  );
}