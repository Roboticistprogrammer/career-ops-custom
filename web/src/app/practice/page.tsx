import { Suspense } from "react";
import { PracticeSkeleton } from "@/components/practice/practice-skeleton";
import { PracticeView } from "@/components/practice/practice-view";

export default function PracticePage() {
  return (
    <Suspense fallback={<PracticeSkeleton />}>
      <PracticeView />
    </Suspense>
  );
}
