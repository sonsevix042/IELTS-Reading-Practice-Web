import { TestLibraryClient } from "@/components/test-library-client";
import { listTestsFromDb } from "@/lib/test-service";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const data = await listTestsFromDb({
    q: "",
    mode: "ALL",
    questionType: "ALL",
    status: "ALL",
    topic: "ALL",
  });

  return (
    <TestLibraryClient
      initialTests={data.tests}
      initialTopics={data.topics}
      initialStats={data.stats}
    />
  );
}
