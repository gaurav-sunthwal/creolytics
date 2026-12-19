import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

type Message = string | { title: string; description?: string };

/** Runs a service call, reports the result as a toast and refreshes the data it changed. */
export function useAction<Args extends unknown[], Result>(
  fn: (...args: Args) => Promise<Result>,
  success?: (result: Result, ...args: Args) => Message | undefined,
) {
  const queries = useQueryClient();
  const { mutate, isPending, variables } = useMutation({
    mutationFn: (args: Args) => fn(...args),
    onSuccess: (result, args) => {
      // Refetches only what is on screen; everything else is marked stale and reloads when it is next shown.
      void queries.invalidateQueries();
      const message = success?.(result, ...args);
      if (typeof message === "string") toast.success(message);
      else if (message) toast.success(message.title, { description: message.description });
    },
    onError: (error) => toast.error(error.message),
  });
  return {
    /** `done` runs only if the call worked, `failed` only if it didn't. */
    run: (args: Args, done?: (result: Result) => void, failed?: () => void) => mutate(args, { onSuccess: done, onError: failed }),
    busy: isPending,
    busyWith: isPending ? variables : undefined,
  };
}
