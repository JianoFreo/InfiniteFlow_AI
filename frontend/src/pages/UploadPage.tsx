import UploadForm from "../components/Upload/UploadForm";
import type { UploadProgressInfo } from "../components/Upload/UploadForm";
import type { JobMode, PreprocessStep } from "../interface/Job";
import { useUsage } from "../lib/usage";

interface UploadPageProps {
  onUpload: (
    input: { file: File; factor: number; mode: JobMode; preprocess: PreprocessStep[] },
    onProgress: (p: UploadProgressInfo) => void,
  ) => Promise<void>;
  onPlans: (reason?: string) => void;
}

const UploadPage = ({ onUpload, onPlans }: UploadPageProps) => {
  const { usage } = useUsage();
  return (
    <div className="mx-auto max-w-2xl pt-6 sm:pt-16">
      <h1 className="mb-8 text-center text-3xl font-semibold tracking-tight">What should we smooth today?</h1>
      {usage?.blocked && (
        <p className="mb-4 break-words border border-warn/40 bg-warn/10 px-4 py-3 text-sm" role="status">
          {usage.blocked.message}
        </p>
      )}
      <UploadForm onSubmit={onUpload} onPlans={onPlans} />
    </div>
  );
};

export default UploadPage;
