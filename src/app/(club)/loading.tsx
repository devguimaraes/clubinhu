import { EyesLoader } from "@/components/brand";
import { Skeleton } from "@/components/ui/skeleton";

export default function ClubLoading() {
  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="flex justify-center py-7">
        <EyesLoader className="w-24 text-rail" />
      </div>
      <div aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="flex gap-3 border-b py-4">
            <Skeleton className="size-11 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2.5 pt-1">
              <Skeleton className="h-3.5 w-2/5" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-4/5" />
              <div className="flex gap-2 pt-1">
                <Skeleton className="h-9 w-16 rounded-full" />
                <Skeleton className="h-9 w-16 rounded-full" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
