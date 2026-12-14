import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiEnabled } from "@/lib/api";
import { toast } from "sonner";

type Message = string | { title: string; description?: string };

/** Runs a service call, reports the result as a toast and refreshes the data it changed. */
export function useAction<Args extends unknown[], Result>(
  fn: (...args: Args) => Promise<Result>,
  success?: (result: Result, ...args: Args) => Message,
) {
  const queries = useQueryClient();
  const { mutate, isPending, variables } = useMutation({
    mutationFn: (args: Args) => fn(...args),
    onSuccess: (result, args) => {
      // Refetches only what is on screen; everything else is marked stale and reloads when it is next shown.
      // The demo data refreshes itself through the provider instead.
      if (apiEnabled) void queries.invalidateQueries();
      const message = success?.(result, ...args);
      if (typeof message === "string") toast.success(message);
      else if (message) toast.success(message.title, { description: message.description });
    },
    onError: (error) => toast.error(error.message),
  });
  return {
    /** The last callback runs only if the call worked. */
    run: (args: Args, done?: (result: Result) => void) => mutate(args, { onSuccess: done }),
    busy: isPending,
    busyWith: isPending ? variables : undefined,
  };
}
